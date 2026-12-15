/**
 * @file index.js
 * @description Core entry point and initialization engine for ShoeBot "error-of-demogorgon" (v3).
 * Responsible for loading environment configurations, initializing the MongoDB persistence layer,
 * instantiating the Discord client with necessary intents/partials, and booting modular handlers.
 *
 * @project ShoeBot "error-of-demogorgon" (v3)
 * @see { @link  https://github.com/Technical-13/ShoeBot/tree/error-of-demogorgon | GitHub Repository Branch }
 *
 * @author Technical-13
 * @see { @link https://github.com/Technical-13 | Technical-13 (GitHub) }
 * @see { @link https://discord.com/users/440752068509040660/ | MagentaRV (Discord) }
 * @see { @link https://ddowiki.com/page/User:Technical_13 | Technical_13 (DDOwiki) }
 * @see { @link https://forums.ddo.com/index.php?members/shoemaker.2824/ | ShoeMaker (DDO Forums) }
 *
 * @license GNU-3
 *
 * @requires dotenv
 * @requires chalk
 */
const modData = { ext: 'js', name: 'index' };
require( 'dotenv' ).config();
const ansi = require( './functions/ansi.js' );
const fs = require( 'fs' );
const { execFileSync } = require( 'child_process' );
const utils = require( './functions/utils.js' )();
const { asBoolean, buildPath, getSecrets, isPlainObject } = utils;
const configPath = buildPath( { ext: 'json', name: 'config' } ).path;
const config = require( configPath );
config.Version.push( execFileSync( 'git', [ 'rev-parse', '--short', 'HEAD' ], { cwd: process.cwd(), encoding: 'utf8' } ).trim() );
config.Version.push( fs.statSync( configPath ).mtime );
const cnslVrbsty = ( def ) => config.Verbosity ?? def ?? 5;
const Err = require( buildPath( { ext: 'js', name: 'Err', type: 'functions' } ).path );//*
const LOG_ACK_TIMEOUT = 1000;
const logger = require( './functions/logger.js' );
const logEvent = async ( logType, logData, bot = null ) => {
  const canEmit = typeof bot?.events?.emit === 'function';
  if ( !canEmit ) { return logger.logEvent( cnslVrbsty(), logType, logData ); }
  let acknowledge, ackState = 'pending', ackTimer;
  const receipt = new Promise( resolve => {
    ackTimer = setTimeout( () => { ackState = 'timedout'; resolve( null ); }, LOG_ACK_TIMEOUT );
    acknowledge = completion => {
      if ( ackState !== 'pending' ) { return false; }
      ackState = 'acknowledged';
      clearTimeout( ackTimer );
      resolve( completion );
      return true;
    };
  } );
  try {
    const emitted = bot.events.emit( 'doLog', logType, logData, acknowledge, cnslVrbsty() );
    if ( !emitted ) {
      clearTimeout( ackTimer );
      return logger.logEvent( cnslVrbsty(), logType, logData );
    }
  }
  catch ( error ) {
    clearTimeout( ackTimer );
    if ( ackState !== 'acknowledged' ) { return logger.logEvent( cnslVrbsty(), logType, logData ); }
  }
  const completion = await receipt;
  if ( ackState !== 'acknowledged' ) { return logger.logEvent( cnslVrbsty(), logType, logData ); }
  return await completion;
};//*/
const envStats = asBoolean( fs.existsSync( './.env' ) ? fs.statSync( './.env' ).isFile() && fs.statSync( './.env' ).size > 0 : false );//*
logEvent( 'log:' + ( envStats ? 'success' : 'error' ), ( envStats ? { message: 'Found non-empty «root»/.env file.' } :
  { message: 'Start aborted.', cause: ( fs.existsSync( './.env' ) ? 'Found an empty' : 'Missing' ) + ' «root»/.env file.' } ) );//*/
const oldEnvStats = fs.existsSync( './.env' ) ? fs.statSync( './.env' ) : null;// DELETE AFTER TRANSITION TO LOGGER
if ( !oldEnvStats?.isFile() || oldEnvStats.size < 1 ) { throw new Err( 'Start aborted.', { cause: 'Missing or empty «root»/.env file.' } ); }// DELETE AFTER TRANSITION TO LOGGER
else { const yayMsg = ansi.success( 'Found non-empty «root»/.env file.' ); console.log( yayMsg ); console.warn( yayMsg ); }// DELETE AFTER TRANSITION TO LOGGER
const zettel = {
  contacts: buildPath( { ext: 'json', name: 'contacts', type: 'jsonObjects' } ),
  db: buildPath( { type: 'mongodb' } ),
//  discord: buildPath( { ext: 'js', name: 'clientDiscord', type: 'functions' } ),
  Err: buildPath( { ext: 'js', name: 'Err', type: 'functions' } ),
  i18n: buildPath( { group: 'i18n', type: 'functions' } ),
  initDB: buildPath( { ext: 'js', name: 'initialize', type: 'mongodb' } ),
  json: buildPath( { type: 'jsonObjects' } ),
  languages: buildPath( { type: 'i18n' } ),
  timeFormat: buildPath( { ext: 'json', name: 'time', type: 'jsonObjects' } ),
  utilities: buildPath( { group: 'Utilities', type: 'functions' } ),
//  webDash: buildPath( { ext: 'js', name: 'server', type: 'webDashboard' } )
};
const { EventEmitter } = require( 'events' );
const bot = {
  ansi: ansi,
  ascii: require( 'ascii-table' ),
  buildPath: buildPath,
  config: config,
//  djs: require( 'discord.js' ),
  e: fs.statSync( './package.json' ).birthtime,
  env: process.env,
  Err: Err,
  events: new EventEmitter(),
  fs: fs,
  secrets: {},
  timeFormat: require( zettel.timeFormat.path ),
  utils: utils,
  z: zettel
};
bot.events.setMaxListeners( config.maxEvents ?? 10 );
module.exports = bot;
logger.initialize( bot.events, cnslVrbsty() );
bot.secrets = getSecrets( 'Core' );
const { env, z } = bot;
const getDatabaseVersions = ( group ) => {
  Object.entries( group ).forEach( ( [ key, value ] ) => {
    if ( isPlainObject( value ) ) { getDatabaseVersions( value ); }
    else {
      let newDate = new Date( value );
      if ( Number.isNaN( newDate.getTime() ) ) {
        newDate = new Date( 0 );
        logEvent( 'log:warn', { cSpecifiers: [ key, value, newDate ], message: 'config.dbData.ver.%s value of `%o` could not be coerced into a valid Date.\n\tDefaulting to %o' } );
        console.log( ansi.warn( 'config.dbData.ver.%s value of `%o` could not be coerced into a valid Date.\n\tDefaulting to %o' ), key, value, newDate );
      }
      config.dbData.ver[ key ] = newDate;
    }
  } );
}
getDatabaseVersions( config.dbData.ver );

// const dClient = require( z.discord.path );
// const iDiscoBots = [ config.idn ];
// const { Personas } = config;
// Personas.forEach( ego => { if ( ego.enabled ) { iDiscoBots.push( ego.idn ); } } );

require( z.initDB.path )().then( async () => {
  console.log( ansi.success( 'Database initialization sequence completed successfully.' ) );
  console.warn( ansi.success( 'Database initialization sequence completed successfully.' ) );

/*  const discord = {};
  for ( const sEgo of iDiscoBots ) {
    const persona = Personas.find( p => p.idn === sEgo );
    discord[ sEgo ] = await dClient( persona );
    if ( !discord[ sEgo ] ) {
      console.log( '%s %s', ansi.error( 'Failed to initialize Discord client:' ), ansi.persona( persona.botName ) );
    }
  }
  bot.discord = discord;//*/

//  require( z.webDash.path )();
} )
.catch( errDB => { throw new Err( 'Start aborted.', errDB ); } );
