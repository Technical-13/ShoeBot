const modData = { ext: 'js', group: 'loggers', name: 'logFile', type: 'functions' };
const fs = require( 'node:fs/promises' );
const path = require( 'path' );
const util = require( 'node:util' );
const buildPath = require( '../Utilities/buildPath.js' );
const zettel = {
  config: buildPath( { ext: 'json', name: 'config' } ),
  dateStrings: buildPath( { ext: 'json', name: 'dateStrings', type: 'jsonObjects' } ),
  Err: buildPath( { ext: 'js', name: 'Err', type: 'functions' } ),
  logger: buildPath( { ext: 'js', name: 'logger', type: 'functions' } )
};
const config = require( zettel.config.path );
const logging = config.Logging || {};
const dateStrings = require( zettel.dateStrings.path );
const { months, weekdays } = dateStrings;
const Err = require( zettel.Err.path );
const logger = require( zettel.logger.path );

/** Validates an IANA time zone identifier.
 *
 * @param { string } timeZone - The IANA time zone to validate.
 * @returns { boolean } True if valid and recognized.
 */
const isValidTimeZone = ( timeZone ) => {
  if ( typeof timeZone !== 'string' || !timeZone ) { return false; }
  try {
    Intl.DateTimeFormat( undefined, { timeZone } );
    return true;
  }
  catch ( objError ) { return false; }
};
const timezone = isValidTimeZone( config.Timezone ) ? config.Timezone : 'UTC';

/** Extracts date and time components using the configured timezone.
 *
 * @param { Date } date - The date to inspect.
 * @returns { Object } The localized date and time components.
 */
const getDateParts = ( date ) => {
  if ( !( date instanceof Date ) || Number.isNaN( date.getTime() ) ) { throw new TypeError( 'A valid Date object is required.' ); }
  const parts = Intl.DateTimeFormat( 'en-US',
    { day: '2-digit', fractionalSecondDigits: 3, hour: '2-digit', hourCycle: 'h23', minute: '2-digit',  month: '2-digit', second: '2-digit', timeZone: timezone, year: 'numeric' }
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
  return { day, hour, millisecond, minute, month, second, weekday, year };
};

/** Gets the ISO week number and week-based year for a date.
 *
 * @param { Object } dateParts - The date components returned by getDateParts().
 * @returns { Object } The ISO week number and corresponding year.
 */
const getISOWeek = ( dateParts ) => {
  const { day, month, year } = dateParts;
  const weekDate = new Date( Date.UTC( year, month - 1, day ) );
  const weekday = ( weekDate.getUTCDay() + 6 ) % 7;
  weekDate.setUTCDate( weekDate.getUTCDate() - weekday + 3 );
  const weekYear = weekDate.getUTCFullYear();
  const firstThursday = new Date( Date.UTC( weekYear, 0, 4 ) );
  firstThursday.setUTCDate( firstThursday.getUTCDate() - ( ( firstThursday.getUTCDay() + 6 ) % 7 ) + 3 );
  const week = 1 + Math.round( ( weekDate - firstThursday ) / 604800000 );
  return { week, year: weekYear };
};

/** Formats a Date using PHP/MediaWiki-style date selectors.
 *
 * @param { Date } date - The date to format.
 * @param { string } pattern - The date format pattern.
 * @returns { string } The formatted date.
 */
const formatDate = ( date, pattern ) => {
  const parts = getDateParts( date );
  const { day, hour, millisecond, minute, month, second, weekday, year } = parts;
  const { week } = getISOWeek( parts );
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
  return pattern.replace( /\\(.)|([YymnFMdjHGisvWNwDlaAghUS])/g, ( match, escaped, token ) => {
    return escaped || tokens[ token ];
  } );
};

/** Gets the timestamp used to generate a log filename.
 *
 * General logs use the start of their rotation period.
 * Crash and initialization logs use the event timestamp.
 *
 * @param { Date } timestamp - The event timestamp.
 * @param { boolean } rotate - Whether to apply the rotation period.
 * @returns { Date } The filename timestamp.
 */
const getFileDate = ( timestamp, rotate ) => {
  if ( !( timestamp instanceof Date ) || Number.isNaN( timestamp.getTime() ) ) { throw new TypeError( 'A valid Date object is required.' ); }
  if ( !rotate ) { return timestamp; }
  const duration = Number( logging.loggerDuration );
  if ( !Number.isFinite( duration ) || duration <= 0 ) { throw new Error( 'Logging.loggerDuration must be a positive number.' ); }
  const durationMS = duration * 1000;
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
  if ( !Number.isInteger( index ) || index < 0 ) { throw new RangeError( 'Counter index must be a non-negative integer.' ); }
  const values = pattern.split( ':' );
  if ( values.length > 2 ) { throw new Error( 'Invalid counter format.' ); }
  let start = values[ 0 ] === '' ? 0 : Number( values[ 0 ] );
  let step = values.length === 1 || values[ 1 ] === '' ? 1 : Number( values[ 1 ] );
  if ( !Number.isFinite( start ) || !Number.isFinite( step ) ) { throw new Error( 'Counter start and step must be valid numbers.' ); }
  const negAbs = ' counter standardized to an absolute value.';
  if ( start < 0 ) { logger.logEvent( 'log:caution', 'Negative start' + negAbs, 1 ); start = Math.abs( start ); }
  if ( step < 0 ) { logger.logEvent( 'log:caution', 'Negative step' + negAbs, 1 ); step = Math.abs( step ); }
  if ( step === 0 ) { logger.logEvent( 'log:caution', 'Zero counter step standardized to 1.', 1 ); step = 1; }
  return String( start + index * step );
};

/*const getRunValues = ( … ) => { …TBD… };*/

/** Builds an absolute log path from its configured pattern.
 *
 * @param { string } pattern - The configured path pattern.
 * @param { Date } timestamp - The date used for date tokens.
 * @param { number } counterIndex - The counter iteration.
 * @returns { string } The generated absolute path.
 */
const buildLogPath = ( pattern, timestamp, counterIndex = 0 ) => {
  if ( typeof pattern !== 'string' ) {
    throw new Err( 'Log paths must be strings beginning with "$' + path.sep + '".', { args: { pattern, timestamp, counterIndex }, module: buildPath( modData ) } );
  }
  let relativePath = pattern.replace( /\\/g, '/' );
  if ( !relativePath.startsWith( '$/' ) ) { logger.logEvent( 'log:caution', 'Log path does not begin with "$' + path.sep + '".  Assuming path starts from root directory.' ); }
  else if ( relativePath.startsWith( '$/' ) ) { relativePath = relativePath.slice( 2 ); }
  relativePath = relativePath.replace( /\{Date:([^}]+)\}/g, ( match, format ) => { return formatDate( timestamp, format ); } );
  relativePath = relativePath.replace( /\{Counter(?::([^}]*))?\}/g, ( match, format = '' ) => { return formatCounter( format, counterIndex ); } );
  const segments = relativePath.split( '/' );
  const filename = segments.pop();
  if ( !filename ) { throw new Err( 'Log path must include a filename.', { args: { pattern, timestamp, counterIndex }, module: buildPath( modData ) } ); }
  const extensionIndex = filename.lastIndexOf( '.' );
  const name = extensionIndex > 0 ? filename.slice( 0, extensionIndex ) : filename;
  const ext = extensionIndex > 0 ? filename.slice( extensionIndex + 1 ) : '';
  const pathData = { ext, name };
  if ( segments[ 0 ] === 'logs' ) { pathData.type = segments.shift(); }
  if ( segments.length ) { pathData.groups = segments; }
  return buildPath( pathData ).path;
};
