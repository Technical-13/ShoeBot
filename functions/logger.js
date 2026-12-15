const modData = { ext: 'js', name: 'logger', type: 'functions' };
const ansi = require( './Utilities/ansi.js' );
const buildPath = require( './Utilities/buildPath.js' );
const modPath = ansi.path( buildPath( modData ).path );
const fs = require( 'fs' );

const eventListener = ( logType, logObject, acknowledge, verbosity = 5 ) => {
  const completion = Promise.resolve().then( () => doLogging( { data: logObject, type: logType, verbosity: verbosity } ) );
  acknowledge( completion );
};

const initialize = ( events, verbosity ) => {
  if ( events.listenerCount( 'doLog', eventListener ) > 0 ) {
    logEvent( verbosity, 'log:warn', { message: 'Logger already running, use `reinitialize` instead if you are trying to reset it.' } );
    return;
  }
  events.on( 'doLog', eventListener );
};

const reinitialize = ( events, verbosity ) => {
  if ( events.listenerCount( 'doLog', eventListener ) === 0 ) {
    logEvent( verbosity, 'log:warn', { message: 'Logger not detected, please use `initialize` instead.' } );
    return;
  }
  do { events.removeListener( 'doLog', eventListener ); }
  while ( events.listenerCount( 'doLog', eventListener ) > 0 );
  events.on( 'doLog', eventListener );
};

const logEvent = ( verbosity, logType, logObject ) => { return doLogging( { data: logObject, type: logType, verbosity: verbosity } ); };
const sendToPathData = { ...modData, group: 'loggers' };
const sendToConsole = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logConsole' } ).path )( logObject ); };
const sendToDatabase = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logDatabase' } ).path )( logObject ); };
const sendToFile = ( logObject ) => { return require( buildPath( { ...sendToPathData, name: 'logFile' } ).path )( logObject ); };

const standardizePlatform = ( errorPlatform, errObject ) => {
  const platform = typeof errorPlatform === 'string' ? errorPlatform.toLowerCase() : '';
  const standardizer = knownErrorPlatforms[ platform ];
  if ( typeof standardizer !== 'function' ) { return errObject; }
  return standardizer( errObject );
};

const doLogging = async ( { data, type, verbosity } ) => {
  const errorPlatform = data?.errorPlatform;
  let logData = data, standardizationError = null;
  if ( errorPlatform ) {
    try { logData = standardizePlatform( errorPlatform, data ); }
    catch ( error ) { standardizationError = error; }
  }
  const logObject = { data: logData, timestamp: new Date(), type: type, verbosity: verbosity };
  if ( standardizationError ) { logObject.standardizationError = standardizationError; }
  const outputs = await Promise.allSettled( [
//    Promise.resolve().then( () => sendToConsole( logObject ) ),//  Comment this out until it is built
//    Promise.resolve().then( () => sendToDatabase( logObject ) ),// Comment this out until it is built
//    Promise.resolve().then( () => sendToFile( logObject ) )//      Comment this out until it is built
  ] );
  return { logObject: logObject, outputs: { /*console: outputs.?[ 0 ], database: outputs.?[ 1 ], file: outputs.?[ 2 ]*/ } };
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
