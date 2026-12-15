const modData = { ext: 'js', group: 'loggers', name: 'logConsole', type: 'functions' };
const fs = require( 'fs' );
const { execFileSync } = require( 'child_process' );
const buildPath = require( '../Utilities/buildPath.js' );
const zettel = {
  ansi: buildPath( { ext: 'js', name: 'ansi', type: 'functions' } ),
  config: buildPath( { ext: 'json', name: 'config' } )
};
const ansi = require( zettel.ansi.path );
const config = require( zettel.config.path );
config.Version.push( execFileSync( 'git', [ 'rev-parse', '--short', 'HEAD' ], { cwd: process.cwd(), encoding: 'utf8' } ).trim() );
config.Version.push( fs.statSync( zettel.config.path ).mtime );

/**
 * Sends a prepared log object to the console.
 *
 * @param { Object } logObject - The prepared logger envelope.
 */
module.exports = ( logObject ) => {
  const { data, timestamp, type, verbosity } = logObject;
  const { cSpecifiers, message } = { cSpecifiers: [], message: '', ...data };
  const time = timestamp.toISOString();
  const tag = ansi.v[ verbosity ]( config.Name + ' v' + config.Version.join( '.' ) + '.' + time );
  let output = [ '%s %s %o', tag, type, data ];
  if ( typeof message === 'string' && message.trim().length ) { output = [ '%s: ' + message, tag, ...cSpecifiers ]; }

  switch ( type ) {
//    case 'log:database' : console.log( ...output ); break;//TBD
//    case 'log:error' : console.log( ...output ); break;//TBD
//    case 'log:fatal' : console.log( ...output ); break;//TBD
//    case 'log:network' : console.log( ...output ); break;//TBD
//    case 'log:success' : console.log( ...output ); break;//TBD
//    case 'log:warn' : console.log( ...output ); break;//TBD
    case 'log:console' : case 'log:debug' : case 'log:info' :
    default : console.log( ...output );
};