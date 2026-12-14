const modData = { ext: 'js', name: 'logger', type: 'functions' };
const ansi = require( './Utilities/ansi.js' );
const buildPath = require( './Utilities/buildPath.js' );
const modPath = ansi.path( buildPath( modData ).path );
const fs = require( 'fs' );
const knownErrorPlatforms = {};
const platformsPath = buildPath( { group: [ 'loggers', 'standardizers' ], type: 'functions' } ).path;
const platforms = {}, strDefinition = 'error handler platform definitions';
const fileSet = fs.readdirSync( platformsPath, { withFileTypes: true } ).filter( file => file.isFile() && file.name.endsWith( '.js' ) );
if ( !fileSet.length ) { console.log( ansi.caution( 'No %s found in `%s` by: %s' ), strDefinition, ansi.path( platformsPath ), ansi.path( modPath ) ); }
else { fileSet.forEach( file => {
  const filename = ( file.name ? file.name.slice( 0, -3 ) : '' );
  if ( filename.toLowerCase() ) { knownErrorPlatforms[ filename.toLowerCase() ] = require( platformsPath + '/' + file.name ); }
  else { console.log( ansi.caution( 'Found invalid file name `%s/%s` loading %s in: %s' ), ansi.path( platformsPath ), ansi.bold( file.name ), strDefinition, ansi.path( modPath ) ); }
} ); }

/* need to figure out how to make this not an issue for before the event emitter is initialized in index.js bot object//*/
bot.events.on( 'doLog', ( logType, logObject, bot = null ) => {
  doLogging( { data: logObject, type: logType } )
    .then( result => acknowledge( result ) )
    .catch( error => acknowledge( { error: error } ) );
} );

const logEvent = ( logType, logObject, bot = null ) => { doLogging( { data: logObject, type: logType } ); };

const sendToConsole = ( logObject ) => { require( buildPath( { ...modData, group: 'loggers', name: 'logConsole' } ).path )( logObject ); };

const sendToDatabase = ( logObject ) => { require( buildPath( { ...modData, group: 'loggers', name: 'logDatabase' } ).path )( logObject ); };

const sendToFile = ( logObject ) => { require( buildPath( { ...modData, group: 'loggers', name: 'logFile' } ).path )( logObject ); };

const standardizePlatform = ( errorPlatform, errObject ) => {
  if ( !knownErrorPlatforms[ errorPlatform ] ) { return errObject; }
  return knownErrorPlatforms[ errorPlatform ]( errObject );
};

const doLogging = ( logObject ) => {
  /* TBD */
  /* ACTUAL COORDINATION FUNCTION THAT DETERMINES WHAT WAS RECEIVED:
   * FROM WHERE, TYPE, AND ACTUAL DATA OBJECT
   * AND THEN PROCESSES IT THROUGH A STANDARDIZATION FUNCTION IF NEEDED AND
   * FORWARDS THE CORRECT INFORMATION TO THE SEND TO FUNCTIONS
  */
};

module.exports = { logEvent };
