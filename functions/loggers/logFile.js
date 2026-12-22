const modData = { ext: 'js', group: 'loggers', name: 'logFile', type: 'functions' };
const util = require( 'node:util' );
const buildPath = require( '../Utilities/buildPath.js' );
const modFullData = buildPath( modData ), modPath = modFullData.path;
const zettel = {
  config: buildPath( { ext: 'json', name: 'config' } ),
  dateStrings: buildPath( { ext: 'json', name: 'dateStrings', type: 'jsonObjects' } ),
  duration: buildPath( { ext: 'js', group: 'Utilities', name: 'duration', type: 'functions' } ),
  Err: buildPath( { ext: 'js', name: 'Err', type: 'functions' } ),
  logging: buildPath( { ext: 'json', name: 'logFileDefaults', type: 'jsonObjects' } ),
  logger: buildPath( { ext: 'js', name: 'logger', type: 'functions' } ),
  paket: buildPath( { ext: 'json', name: 'package' } ),
  utils: buildPath( { ext: 'js', name: 'utils', type: 'functions' } )
};
const config = require( zettel.config.path );
const defLogging = fm.getJSON( zettel.logging.path );
const { Logging = defLogging, Timezone } = config;
const dateStrings = require( zettel.dateStrings.path );
const getDurationString = require( zettel.duration.path );
const Err = require( zettel.Err.path );
const logger = require( zettel.logger.path );
const paket = require( zettel.paket.path );
const { count, dS, fm, isPlainObject } = require( zettel.utils.path );
const { asNonFinite, getType } = dS;
const { months, weekdays } = dateStrings;
const logging = Logging || ;

/** Validates an IANA time zone identifier.
 *
 * @param { string } timeZone - The IANA time zone to validate.
 * @returns { boolean } True if valid and recognized.
 */
const isValidTimeZone = ( timeZone ) => {
  if ( !timeZone || typeof timeZone !== 'string' ) { return false; }
  try { Intl.DateTimeFormat( undefined, { timeZone } ); return true; }
  catch ( objError ) { return false; }
};
const timezone = isValidTimeZone( Timezone ) ? Timezone : 'UTC';

/** Extracts date and time components using the configured timezone.
 *
 * @param { Date } date - The date to inspect.
 * @returns { Object } The localized date and time components.
 */
const getDateParts = ( date ) => {
  if ( !( date instanceof Date ) || Number.isNaN( date.getTime() ) ) { throw new TypeError( 'A valid Date object is required.' ); }
  const parts = Intl.DateTimeFormat( 'en-US',
    { day: '2-digit', fractionalSecondDigits: 3, hour: '2-digit', hourCycle: 'h23', minute: '2-digit', month: '2-digit', second: '2-digit', timeZone: timezone, year: 'numeric' }
  ).formatToParts( date );
  const values = Object.fromEntries( parts.map( part => [ part.type, part.value ] ) );
  const year = Number( values.year );
  const month = Number( values.month );
  const day = Number( values.day );
  const hour = Number( values.hour );
  const minute = Number( values.minute );
  const second = Number( values.second );
  const millisecond = Number( values.fractionalSecond );
  const weekday = new Date( Date.UTC( year, month - 1, day ) ).getUTCDay();
  const weekDate = new Date( Date.UTC( year, month - 1, day ) );
  const weekDay = ( weekDate.getUTCDay() + 6 ) % 7;
  weekDate.setUTCDate( weekDate.getUTCDate() - weekDay + 3 );
  const weekYear = weekDate.getUTCFullYear();
  const firstThursday = new Date( Date.UTC( weekYear, 0, 4 ) );
  firstThursday.setUTCDate( firstThursday.getUTCDate() - ( ( firstThursday.getUTCDay() + 6 ) % 7 ) + 3 );
  const week = 1 + Math.round( ( weekDate - firstThursday ) / 604800000 );
  return { day, hour, millisecond, minute, month, second, week, weekday, weekYear, year };
};

/** Formats a Date using PHP/MediaWiki-style date selectors.
 *
 * @param { Date } date - The date to format.
 * @param { string } pattern - The date format pattern.
 * @returns { string } The formatted date.
 */
const formatDate = ( date, pattern ) => {
  const { day, hour, millisecond, minute, month, second, week, weekday, year } = getDateParts( date );
  const hour12 = hour % 12 || 12;
  const secondsSinceMidnight = hour * 3600 + minute * 60 + second;
  const tokens = {
    A: hour < 12 ? 'AM' : 'PM',
    a: hour < 12 ? 'am' : 'pm',
    D: weekdays.short[ weekday ],
    d: String( day ).padStart( 2, '0' ),
    F: months.long[ month - 1 ],
    G: String( hour ),
    g: String( hour12 ),
    H: String( hour ).padStart( 2, '0' ),
    h: String( hour12 ).padStart( 2, '0' ),
    i: String( minute ).padStart( 2, '0' ),
    j: String( day ),
    l: weekdays.long[ weekday ],
    M: months.short[ month - 1 ],
    m: String( month ).padStart( 2, '0' ),
    N: String( weekday || 7 ),
    n: String( month ),
    s: String( second ).padStart( 2, '0' ),
    S: String( secondsSinceMidnight ),
    U: String( Math.floor( date.getTime() / 1000 ) ),
    v: String( millisecond ).padStart( 3, '0' ),
    W: String( week ).padStart( 2, '0' ),
    w: String( weekday ),
    Y: String( year ),
    y: String( year ).slice( -2 ),
  };
  return pattern.replace( /\\(.)|([YymnFMdjHGisvWNwDlaAghUS])/g, ( match, escaped, token ) => { return escaped || tokens[ token ]; } );
};

/** Gets the timestamp used to generate a log filename.
 *
 * General logs use the start of their rotation period.
 * Crash and initialization logs use the event timestamp.
 *
 * @param { Date } timestamp - The event timestamp.
 * @param { boolean } useExact - Use the exact timestamp instead of grouping by `Logging.loggerDuration`.
 * @returns { Date } The filename timestamp.
 */
const getFileDate = ( timestamp, useExact = false ) => {
  if ( !( timestamp instanceof Date ) || Number.isNaN( timestamp.getTime() ) ) { throw new TypeError( 'A valid Date object is required.' ); }
  const logDuration = ( !logging.loggerDuration || !Number.isFinite( Number( logging.loggerDuration ) ) ? 0 : Number( logging.loggerDuration ) );
  if ( useExact || logDuration === 0 ) { return timestamp; }
  if ( logDuration < 0 ) { throw new RangeError( 'Logging.loggerDuration must not be a negative number.' ); }
  const durationMS = logDuration * 1000;
  const periodStart = Math.floor( timestamp.getTime() / durationMS ) * durationMS;
  return new Date( periodStart );
};

/** Formats a counter token using its optional start and step values.
 *
 * Supported formats: '', '42', ':2', and '8:5'.
 *
 * @param { string } pattern - The counter token configuration.
 * @param { number } index - The zero-based counter iteration.
 * @returns { string } The formatted counter value.
 */
const formatCounter = ( pattern = '', index = 0 ) => {
  if ( !Number.isInteger( index ) ) { throw new RangeError( 'Counter index must be a non-negative integer.' ); }
  const validFormat = {
    invalid: '`{Counter' + ( pattern ? ':' + pattern : '' ) + '}` is invalid.',
    negAbs: ' counter standardized to its absolute value.',
    valid: [
      '`{Counter}` only accepts the following two options - in order the order of `{Counter:START_VALUE:STEP_VALUE}`:',
      '`START_VALUE`: An integer\'s absolute value. (default: 0)',
      '`STEP_VALUE`: An integer\'s absolute value. (default: 1)'
    ]
  };
  const invalidFormat = validFormat.invalid + ' ' + validFormat.valid.join( '\n\t' );
  if ( typeof pattern !== 'string' ) { throw new TypeError( invalidFormat ); }
  if ( index < 0 ) {
    logger.logEvent( 'log:warn', { cSpecifiers: [ modPath, { pattern, index } ], message: 'Received a negative index integer in `%s:formatCounter( pattern, index )`: %o' } );
    index = 0;
  }
  const values = pattern.split( ':' );
  if ( values.length > 2 ) { throw new RangeError( invalidFormat ); }
  const isStartValid = !values[ 0 ] || ( typeof values[ 0 ] === 'string' && Number.isInteger( Number( values[ 0 ] ) ) );
  const isStepValid = !values[ 1 ] || ( typeof values[ 1 ] === 'string' && Number.isInteger( Number( values[ 1 ] ) ) );
  if ( !isStartValid || !isStepValid ) { throw new TypeError( invalidFormat ); }
  let start = !values[ 0 ] ? 0 : Number( values[ 0 ] );
  let step = !values[ 1 ] ? 1 : Number( values[ 1 ] );
  if ( start < 0 ) { logger.logEvent( 'log:caution', { message: 'Negative start' + validFormat.negAbs } ); start = Math.abs( start ); }
  if ( step < 0 ) { logger.logEvent( 'log:caution', { message: 'Negative step' + validFormat.negAbs } ); step = Math.abs( step ); }
  if ( step === 0 ) { logger.logEvent( 'log:caution', { cSpecifiers: [ 1, 0 ], message: 'Counter step standardized to %d as you are not counting if step is %d.' } ); step = 1; }
  return String( start + ( index * step ) );
};

/** Formats a runtime value using the specified Run token option.
 *
 * @param { string } pattern - The Run token option, excluding the `{Run:}` delimiters.
 * @returns { string } The requested runtime value.
 * @throws { TypeError } The pattern is not a string.
 * @throws { RangeError } The pattern contains too few or too many components.
 * @throws { SyntaxError } The requested token or option is unsupported.
 */
const getRunValues = ( pattern = '' ) => {
  const validFormat = {
    invalid: '`{Run' + ( pattern ? ':' + pattern : '' ) + '}` is invalid.',
    valid: [
      '`{Run}` requires at least one of the following options:',
      '`{Run:cycles}`: Number of times the bot instance has been successfully reinitialized.',
      '`{Run:pid}`: Node.js process ID.',
      '`{Run:uptime}`: Compact process uptime, eg `2w3d9h17m24s`.',
      '\t`{Run:uptime:s}`: Total elapsed uptime in seconds, eg `1502244`.',
      '`{Run:version}`: Full bot version eg `v3.0.42`.',
      '\t`{Run:version:major}`: Major version component.',
      '\t`{Run:version:minor}`: Minor version component.',
      '\t`{Run:version:patch}`: Patch version component.',
      '\t`{Run:version:build}`: Alias for `version:patch`.'
    ]
  };
  const invalidFormat = validFormat.invalid + ' ' + validFormat.valid.join( '\n\t' );
  if ( typeof pattern !== 'string' ) { throw new TypeError( invalidFormat ); }
  const values = pattern.toLowerCase().split( ':' ).filter( v => !!v );
  if ( !values.length || values.length > 2 ) { throw new RangeError( invalidFormat ); }
  switch ( values[ 0 ] ) {
    case 'cycles' : return String( config.Cycles ); break;
    case 'pid' :
      if ( values.length === 1 ) { return String( process.pid ); }
      else { throw new SyntaxError( invalidFormat ); }
      break;
    case 'uptime' :
      const totalMilliseconds = Date.now() - process.startedAt.getTime();
      if ( values[ 1 ] === 's' ) { return String( Math.floor( totalMilliseconds / 1000 ) ); }
      else if ( values.length === 1 ) { return getDurationString( totalMilliseconds, { getMos: true, getWks: true, getSecs: true }, 'short' ); }
      else { throw new SyntaxError( invalidFormat ); }
      break;
    case 'version' :
      const { Version } = paket;
      if ( values.length === 1 ) { return 'v' + Version; }
      const verParts = Version.split( '.' );
      switch ( values[ 1 ] ) {
        case 'major' : return verParts[ 0 ]; break;
        case 'minor' : return verParts[ 1 ]; break;
        case 'build' : case 'patch' : return verParts[ 2 ]; break;
        default : throw new SyntaxError( invalidFormat );
      }
      break;
    default : throw new SyntaxError( invalidFormat );
  }
};

/** Builds an absolute log path from its configured pattern.
 *
 * @param { string } pattern - The configured path pattern.
 * @param { Date } timestamp - The date used for date tokens.
 * @param { number } counterIndex - The counter iteration.
 * @returns { string } The generated absolute path.
 */
const buildLogPath = ( pattern, timestamp, counterIndex = 0 ) => {
  if ( typeof pattern !== 'string' ) {
    throw new Err( 'Log paths must be strings beginning with "$' + path.sep + '".', { args: { pattern, timestamp, counterIndex }, module: modFullData } );
  }
  let relativePath = pattern.replace( /\\/g, '/' );
  if ( !relativePath.startsWith( '$/' ) ) {
    logger.logEvent( 'log:caution', { cSpecifiers: [ path.sep ], message: 'Log path does not begin with "$%s".  Assuming path starts from root directory.' } );
    if ( relativePath.startsWith( '/' ) ) { relativePath = relativePath.slice( 1 ); }
  }
  else { relativePath = relativePath.slice( 2 ); }
  relativePath = relativePath.replace( /\{Counter(?::([^}]*))?\}/g, ( match, format = '' ) => { return formatCounter( format, counterIndex ); } );
  relativePath = relativePath.replace( /\{Date(?::([^}]+))?\}/g, ( match, format ) => { return formatDate( timestamp, format ); } );
  relativePath = relativePath.replace( /\{Run(?::([^}]+))?\}/g, ( match, format ) => { return getRunValues( format ); } );
  const segments = relativePath.split( '/' );
  const filename = segments.pop();
  if ( !filename || filename === '.' || filename === '..' ) {
    throw new Err( 'Log path must include a filename.', { args: { pattern, timestamp, counterIndex }, module: modFullData } );
  }
  const extensionIndex = filename.lastIndexOf( '.' );
  const name = extensionIndex > 0 ? filename.slice( 0, extensionIndex ) : filename;
  const ext = extensionIndex > 0 ? filename.slice( extensionIndex + 1 ) : '';
  const pathData = { ext, name };
  const groups = segments.filter( ( segment, i ) => {
    if ( !segment || segment === '.' ) { return false; }
    if ( segment === '..' ) {
      logger.logEvent( 'log:caution', { cSpecifiers: [ i ], message: 'Log paths must be absolute and can not contain invalid `..` segments. Discarding invalid segment %d.' } );
      return false;
    }
    return true;
  } );
  if ( groups.length === 1 ) { pathData.group = groups[ 0 ]; }
  else if ( groups.length > 1 ) { pathData.groups = groups; }
  return buildPath( pathData ).path;
};

/** Maps the types for the entries of an asset object */
const assetMapper = ( assets ) => {
  if ( !isPlainObject( assets ) ) { throw new TypeError( '`assets` must be a plain object.' ); }
  let { maxContainerDepth, maxInlineLength } = logging;
  maxContainerDepth = asNonFinite( maxContainerDepth ) === 'Infinity' ? Infinity : asInteger( maxContainerDepth ) ?? defLogging.maxContainerDepth;
  maxInlineLength = asNonFinite( maxInlineLength ) === 'Infinity' ? Infinity : asInteger( maxInlineLength ) ?? defLogging.maxInlineLength;
  const limits = { maxContainerDepth, maxInlineLength };
  Object.entries( limits ).forEach( ( [ name, value ] ) => {
    if ( value === Infinity ) {
      logger.logEvent( 'log:caution', { cSpecifiers: [ name ], message: 'Logging.%s is set to `Infinity`. This could be a bad idea.' } );
      return;
    }
    if ( !Number.isSafeInteger( value ) || value < 0 ) { throw new RangeError( 'Logging.' + name + ' must be a non-negative integer or `Infinity`.' ); }
  } );
  const ancestors = new WeakSet();
  const mapValue = ( value, depth ) => {
    const type = getType( value );
    const isArray = Array.isArray( value );
    const isObject = type === 'JavaScript:Object' && isPlainObject( value );
    if ( !isArray && !isObject ) { return type; }
    const isEmpty = isArray ? value.length === 0 : Object.keys( value ).length === 0;
    if ( isEmpty ) { return type; }
    if ( depth >= maxContainerDepth ) { return type; }
    if ( ancestors.has( value ) ) { return type; }
    let serialized;
    try { serialized = JSON.stringify( value ); }
    catch ( objError ) { return type; }
    if ( typeof serialized !== 'string' ) { return type; }
    if ( serialized.length > maxInlineLength ) { return type; }
    ancestors.add( value );
    let mapped;
    if ( isArray ) { mapped = value.map( item => mapValue( item, depth + 1 ) ); }
    else { mapped = Object.fromEntries(  Object.entries( value ).map( ( [ key, item ] ) => { return [ key, mapValue( item, depth + 1 ) ]; } ) ); }
    ancestors.delete( value );
    return mapped;
  };
  return Object.fromEntries( Object.entries( assets ).map( ( [ key, value ] ) => { return [ key, mapValue( value, 0 ) ]; } ) );
};

/** Collects, interprets, and organizes the inputs needed to build the log file body.
 *
 * @param { Object } logObj - the logObj package for the contents of the body.
 * @param { string } format - a supported output language formatting type.
 * @returns { Object } Will have to return an object of componets for the logWriter to determine what to do with.
 * @throws { RangeError } - when format isn't a supported option.
 * @throws { TypeError } - when logObj and format aren't the proper types.
 */
const prepareBody = ( logObj, format ) => {
  if ( !isPlainObject( logObj ) ) { throw new TypeError( '`' + typeof logObj + '` is not the expected `Object` type for `logObj` in `' + modPath + ':bodyBuilder()`' ); }
  if ( typeof format !== 'string' ) { throw new TypeError( '`' + typeof format + '` is not the expected `string` type for `format` in `' + modPath + ':bodyBuilder()`' ); }
  const KNOWN_FORMATS = { 'chalk': [ 'ansi' ], 'json': [ 'json' ], 'markdown': [ 'md' ], 'plaintext': [ 'log', 'txt' ] };
  const arrFormats = Object.entries( KNOWN_FORMATS ).flatMap( [ key, values ] => { return [ key, ...values ]; } );
  if ( arrFormats.indexOf( format ) === -1 ) { throw new RangeError( '`' + format + '` is not a supported output `format` for `' + modPath + ':bodyBuilder()`' ); }
  const useFormat = KNOWN_FORMATS[ format ] ? format : Object.keys( KNOWN_FORMATS ).find( key => { return KNOWN_FORMATS[ key ].includes( format ); } );
  const { logData, standardizationError, timestamp, type, verbosity } = logObj;
  const { cSpecifiers = [], errorPlatform, message: rawMsg, showTag, showTime, ...extraAssets } = logData;
  const usedSpecifiers = count( message, /%%|%[Ocdfios]/g ) - count( message, /%%/g );
  extraAssets.cSpecOverflow = cSpecifiers.length > usedSpecifiers ? cSpecifiers.slice( usedSpecifiers ) : [];
  const message = usedSpecifiers > 0 ? util.format( rawMsg, ...cSpecifiers.slice( 0, usedSpecifiers ) ) : rawMsg.replace( /%%/g, '%' );
  const body = { message, standardizationError, timestamp, type, verbosity };
  /* TBD */

  /* TBD */
  return { body, extraAssets, format: useFormat };
};
