const modData = { ext: 'js', group: 'loggers', name: 'logFile', type: 'functions' };
const fs = require( 'node:fs/promises' );
const util = require( 'node:util' );

const buildPath = require( '../Utilities/buildPath.js' );
const config = require( buildPath( { ext: 'json', name: 'config' } ).path );

const logging = config.Logging || {};
const root = buildPath().path;

// Unique to this instance of the bot.
const runID = Date.now() + '-' + process.pid;

const openFiles = new Map();
let writeQueue = Promise.resolve();

/**
 * Formats a Date using the supported filename tokens.
 *
 * @param { Date } date - The date to format.
 * @param { string } pattern - The date format pattern.
 * @returns { string } The formatted date.
 */
const formatDate = ( date, pattern ) => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes();
  const second = date.getUTCSeconds();
  const millisecond = date.getUTCMilliseconds();

  const tokens = {
    YYYY: String( year ),
    YY: String( year ).slice( -2 ),
    MM: String( month ).padStart( 2, '0' ),
    DD: String( day ).padStart( 2, '0' ),
    HH: String( hour ).padStart( 2, '0' ),
    hh: String( hour % 12 || 12 ).padStart( 2, '0' ),
    mm: String( minute ).padStart( 2, '0' ),
    ss: String( second ).padStart( 2, '0' ),
    SSS: String( millisecond ).padStart( 3, '0' ),
    GGGG: String( getISOWeekYear( date ) ),
    WW: String( getISOWeek( date ) ).padStart( 2, '0' ),
  };

  return pattern.replace( /GGGG|YYYY|SSS|YY|MM|DD|HH|hh|mm|ss|WW/g, token => tokens[ token ] );
};

/**
 * Gets the ISO week number for a date.
 *
 * @param { Date } date - The date to inspect.
 * @returns { number } The ISO week number.
 */
const getISOWeek = ( date ) => {
  const weekDate = new Date( Date.UTC( date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() ) );
  const weekday = weekDate.getUTCDay() || 7;

  weekDate.setUTCDate( weekDate.getUTCDate() + 4 - weekday );

  const yearStart = new Date( Date.UTC( weekDate.getUTCFullYear(), 0, 1 ) );

  return Math.ceil( ( ( weekDate - yearStart ) / 86400000 + 1 ) / 7 );
};

/**
 * Gets the ISO week-based year for a date.
 *
 * @param { Date } date - The date to inspect.
 * @returns { number } The ISO week-based year.
 */
const getISOWeekYear = ( date ) => {
  const weekDate = new Date( Date.UTC( date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() ) );
  const weekday = weekDate.getUTCDay() || 7;

  weekDate.setUTCDate( weekDate.getUTCDate() + 4 - weekday );

  return weekDate.getUTCFullYear();
};

/**
 * Gets the timestamp used to generate a log filename.
 *
 * General logs use the start of their rotation period.
 * Crash and initialization logs use the event timestamp.
 *
 * @param { Date } timestamp - The event timestamp.
 * @param { boolean } rotate - Whether to apply the rotation period.
 * @returns { Date } The filename timestamp.
 */
const getFileDate = ( timestamp, rotate ) => {
  if ( !rotate ) { return timestamp; }

  const duration = Number( logging.loggerDuration );

  if ( !Number.isFinite( duration ) || duration <= 0 ) {
    throw new Error( 'Logging.loggerDuration must be a positive number.' );
  }

  const durationMS = duration * 1000;
  const periodStart = Math.floor( timestamp.getTime() / durationMS ) * durationMS;

  return new Date( periodStart );
};

/**
 * Builds an absolute log path from its configured pattern.
 *
 * @param { string } pattern - The configured path pattern.
 * @param { Date } timestamp - The date used for date tokens.
 * @returns { string } The generated absolute path.
 */
const buildLogPath = ( pattern, timestamp ) => {
  if ( typeof pattern !== 'string' || !pattern.startsWith( '$/' ) ) {
    throw new Error( 'Log paths must be strings beginning with "$/".' );
  }

  let relativePath = pattern.slice( 2 );

  relativePath = relativePath.replace( /\{Date:([^}]+)\}/g, ( match, format ) => {
    return formatDate( timestamp, format );
  } );

  const parsed = path.parse( relativePath );
  const groups = parsed.dir ? parsed.dir.split( path.sep ) : [];

  const pathData = {
    ext: parsed.ext ? parsed.ext.slice( 1 ) : '',
    name: parsed.name,
  };

  if ( groups.length ) { pathData.group = groups; }

  return buildPath( pathData ).path;
};

/**
 * Resolves a unique filename for this run.
 *
 * Existing files are never reused. A counter is added when a filename
 * collision occurs, whether or not the pattern includes {Counter}.
 *
 * @param { string } pattern - The configured path pattern.
 * @param { Date } timestamp - The date used for filename generation.
 * @returns { Promise< string > } The unique absolute filename.
 */
const getLogFile = async ( pattern, timestamp ) => {
  const cacheKey = pattern + '|' + timestamp.getTime();

  if ( openFiles.has( cacheKey ) ) { return openFiles.get( cacheKey ); }

  const relativePattern = pattern.replace( /\{Date:([^}]+)\}/g, ( match, format ) => {
    return formatDate( timestamp, format );
  } );

  const hasCounter = relativePattern.includes( '{Counter}' );
  let counter = 1;

  while ( true ) {
    const counterPath = relativePattern.replace( /\{Counter\}/g, String( counter ) );
    const parsed = path.parse( counterPath );
    const groups = parsed.dir ? parsed.dir.split( path.sep ) : [];

    let filename = parsed.name;

    // Every run gets its own files, even within the same rotation period.
    filename += ' (' + runID + ')';

    if ( !hasCounter && counter > 1 ) {
      filename += ' (' + counter + ')';
    }

    const pathData = {
      ext: parsed.ext ? parsed.ext.slice( 1 ) : '',
      name: filename,
    };

    if ( groups.length ) { pathData.group = groups; }

    const fullPath = buildPath( pathData ).path;

    await fs.mkdir( path.dirname( fullPath ), { recursive: true } );

    try {
      const file = await fs.open( fullPath, 'wx' );
      await file.close();

      openFiles.set( cacheKey, fullPath );

      return fullPath;
    }
    catch ( error ) {
      if ( error.code !== 'EEXIST' ) { throw error; }
      counter++;
    }
  }
};

/**
 * Formats a prepared log envelope as readable text.
 *
 * @param { Object } logObject - The prepared logger envelope.
 * @returns { string } The formatted log record.
 */
const formatRecord = ( logObject ) => {
  const { data, timestamp, type, verbosity } = logObject;

  const header = '[' + timestamp.toISOString() + '] [' + type + '] [verbosity ' + verbosity + ']';
  const content = util.inspect( data, {
    breakLength: 120,
    colors: false,
    compact: false,
    depth: null,
  } );

  return header + '\n' + content + '\n\n';
};

/**
 * Writes a prepared log object to its configured destination.
 *
 * @param { Object } logObject - The prepared logger envelope.
 * @returns { Promise< void > } Resolves when the record has been written.
 */
const writeLog = async ( logObject ) => {
  const { timestamp, type } = logObject;
  const eventDate = timestamp instanceof Date ? timestamp : new Date( timestamp );

  if ( Number.isNaN( eventDate.getTime() ) ) {
    throw new Error( 'Invalid log timestamp received.' );
  }

  let pattern;
  let fileDate = eventDate;
  let rotate = false;

  switch ( type ) {
    case 'log:fatal':
      pattern = logging.crashPath;
      break;

    case 'log:initialization':
      pattern = logging.initializationPath;
      break;

    default:
      pattern = logging.loggerPath;
      rotate = true;
      fileDate = getFileDate( eventDate, rotate );
  }

  const fullPath = await getLogFile( pattern, fileDate );

  await fs.appendFile( fullPath, formatRecord( logObject ), 'utf8' );
};

/**
 * Sends a prepared log object to a log file.
 *
 * Writes are serialized to avoid overlapping file operations.
 *
 * @param { Object } logObject - The prepared logger envelope.
 * @returns { Promise< void > } Resolves when the record has been written.
 */
module.exports = ( logObject ) => {
  const write = writeQueue.then( () => writeLog( logObject ) );

  // Keep the queue usable if an individual write fails.
  writeQueue = write.catch( () => {} );

  return write;
};