const modData = { ext: 'js', group: 'Utilities', name: 'getSecrets', type: 'functions' };
const chalk = require( 'chalk' );
const utils = require( '../utils.js' )();
const { buildPath, isPlainObject } = utils;
require( 'dotenv' ).config();

module.exports = ( strPersona ) => {
  const bot = require( process.cwd() );
  const envSecrets = ( !bot?.secrets ? {} : { ...bot.secrets } );
  if ( !envSecrets[ strPersona ] ) { envSecrets[ strPersona ] = {}; }
  Object.entries( process.env ).forEach( ( [ key, value ] ) => {
    if ( !key.startsWith( strPersona + '.' ) ) { return; }
    const keys = key.split( '.' ).splice( 1 );
    const lastKey = keys.pop();
    const target = keys.reduce( ( obj, segment ) => {
      if ( !Object.prototype.hasOwnProperty.call( obj, segment ) ) { obj[ segment ] = {}; }
      else if ( !isPlainObject( obj[ segment ] ) ) {
        const warning = 'Environment key `%s` may be malformed; detected type `%s` instead of `plain object`';
        const detectedType = chalk.bold( Array.isArray( obj[ segment ] ) ? 'array' : obj[ segment ] === null ? 'null' : typeof obj[ segment ] );
        console.log( '%s ' + warning + '.', chalk.bold.yellow( '[WARNING]' ), chalk.bold( key ), detectedType );
        console.warn( warning + ' in %s.', chalk.bold( key ), detectedType, chalk.hex( 'FFA500' ).bold( buildPath( modData ).path ) );
        obj[ segment ] = {};
      }
      return obj[ segment ];
    }, envSecrets[ strPersona ] );
    target[ lastKey ] = value;
  } );
  return envSecrets;
};
