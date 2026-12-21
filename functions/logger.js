const modData = { ext: 'js', name: 'logger', type: 'functions' };

/* HEADER */
const util = require( 'node:util' );
const ansi = require( './ansi.js' );
const buildPath = require( './Utilities/buildPath.js' );
const modPath = ansi.path( buildPath( modData ).path );
const { isPlainObject } = require( buildPath( { ...modData, group: 'Utilities', name: 'dataStructures' } ).path );

/* HEADER */
const eventListener = ( logType, logObject, acknowledge, verbosity = 5 ) => {
  const completion = Promise.resolve().then( () => doLogging( { data: logObject, type: logType, verbosity: verbosity } ) );
  acknowledge( completion );
};

/* HEADER */
const initialize = ( events, verbosity ) => {
  if ( events.listenerCount( 'doLog', eventListener ) > 0 ) {
    logEvent( 'log:warn', { message: 'Logger already running, use `reinitialize` instead if you are trying to reset it.' }, verbosity );
    return;
  }
  events.on( 'doLog', eventListener );
};

/* HEADER */
const reinitialize = ( events, verbosity ) => {
  if ( events.listenerCount( 'doLog', eventListener ) === 0 ) {
    logEvent( 'log:warn', { message: 'Logger not detected, please use `initialize` instead.' }, verbosity );
    return;
  }
  do { events.removeListener( 'doLog', eventListener ); }
  while ( events.listenerCount( 'doLog', eventListener ) > 0 );
  events.on( 'doLog', eventListener );
};

/* HEADER */
const logEvent = ( logType, logObject, verbosity = 5 ) => { return doLogging( { data: logObject, type: logType, verbosity: verbosity } ); };

/* HEADER */
const sendToPathData = { ...modData, group: 'loggers' };

/* HEADER */
const sendToConsole = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logConsole' } ).path )( logObject ); };

/* HEADER */
const sendToDatabase = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logDatabase' } ).path )( logObject ); };

/* HEADER */
const sendToFile = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logFile' } ).path )( logObject ); };

/* HEADER */
const standardizePlatform = ( errorPlatform, errObject ) => {
  const platform = typeof errorPlatform === 'string' ? errorPlatform.toLowerCase() : '';
  const standardizer = knownErrorPlatforms[ platform ];
  if ( typeof standardizer !== 'function' ) { return errObject; }
  return standardizer( errObject );
};

/* HEADER */
const doLogging = async ( { data, type, verbosity } ) => {
  if ( typeof type !== 'string' ) { type = isPlainObject( type ) ? 'unknownType' : String( type ); }
  verbosity = !Number.isFinite( Number( verbosity ) ) ? 5 : Number( verbosity );
  const errorPlatform = data?.errorPlatform;
  let logData = data, standardizationError = null;
  if ( errorPlatform ) {
    try { logData = standardizePlatform( errorPlatform, data ); }
    catch ( error ) { standardizationError = error; }
  }
  if ( type.slice( 4 ) !== 'log:' ) {
    logEvent( 'log:caution', { cSpecifiers: [ modPath ], message: '`%s:doLogging()` received `type` without `log:` prefix - standardizing to `LOG:`.' }, verbosity );
    type = 'LOG:' + type;
  }
  const logObject = { data: logData, timestamp: new Date(), type: type, verbosity: verbosity };
  if ( standardizationError ) { logObject.standardizationError = standardizationError; }
  const outputs = await Promise.allSettled( [
    Promise.resolve().then( () => sendToConsole( logObject ) ),
//    Promise.resolve().then( () => sendToDatabase( logObject ) ),// Comment this out until it is built
//    Promise.resolve().then( () => sendToFile( logObject ) )//      Comment this out until it is built
  ] );
  return { logObject: logObject, outputs: { console: outputs.?[ 0 ], /*database: outputs.?[ 1 ], file: outputs.?[ 2 ]*/ } };
};

const knownErrorPlatforms = {};
const platformsPath = buildPath( { group: [ 'loggers', 'standardizers' ], type: 'functions' } ).path;
const strDefinition = 'error handler platform definitions';
try {//console stuff here should use doLogging() instead.
  const fileSet = fs.readdirSync( platformsPath, { withFileTypes: true } ).filter( file => file.isFile() && file.name.endsWith( '.js' ) );
  if ( !fileSet.length ) { console.log( ansi.caution( 'No %s found in `%s` by: %s' ), strDefinition, ansi.path( platformsPath ), ansi.path( modPath ) ); }
  else { fileSet.forEach( file => {
    const filename = ( file.name ? file.name.slice( 0, -3 ) : '' );
    if ( filename.toLowerCase() ) { knownErrorPlatforms[ filename.toLowerCase() ] = require( platformsPath + '/' + file.name ); }
    else { console.log( ansi.caution( 'Found invalid file name `%s/%s` loading %s in: %s' ), ansi.path( platformsPath ), ansi.bold( file.name ), strDefinition, ansi.path( modPath ) ); }
  } ); }
}
catch ( errObject ) { doLogging( { data: { cSpecifiers: [ modPath, strDefinition, ansi.path( platformsPath ) ], message: '%s %s directory, %s, is missing.' }, type: 'log:error' } ); }

module.exports = { initialize, logEvent, reinitialize };
