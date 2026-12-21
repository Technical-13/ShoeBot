const modData = { ext: 'js', group: 'loggers', name: 'logConsole', type: 'functions' };
const buildPath = require( '../Utilities/buildPath.js' );
const zettel = {
  ansi: buildPath( { ext: 'js', name: 'ansi', type: 'functions' } ),
  Err: buildPath( { ext: 'js', name: 'Err', type: 'functions' } ),
  paket: buildPath( { ext: 'json', name: 'package' } )
};
const ansi = require( zettel.ansi.path );
const Err = require( zettel.Err.path );
const paket = require( zettel.paket.path );

/**
 * Sends a prepared log object to the console.
 *
 * @param { Object } logObject - The prepared logger envelope.
 */
module.exports = ( logObject ) => {
  const { data, timestamp, verbosity } = logObject, type = typeof type === 'string' ? type.toLowerCase() : null;
  const { cSpecifiers, message: msg, showTag, showTime } = { cSpecifiers: [], message: '', showTag: true, showTime: true, ...data };
  const tag = showTag ? ansi.v[ verbosity ]( '[' + paket.name + ' v' + paket.version + ']' ) : '';
  const time = showTime ? '[' + timestamp.toISOString() + ']' : '';
  const tt = tag + ( showTag && showTime ? ' ' : '' ) + time + ( showTag || showTime ? ': ' : '' );
  let message = '%s%o', output = [ tt, data ];
  if ( typeof msg === 'string' && msg.trim().length ) { message = '%s' + msg; output = [ tt, ...cSpecifiers ]; }

  switch ( type ) {
/*    case 'log:caution' : console.warn( ansi.caution( message ), ...output ); break;// TBD */
    case 'log:console' : console.log( message, ...output ); break;
/*    case 'log:database' : console.warn( ansi.dbErr( message ), ...output ); break;// TBD */
    case 'log:debug' : console.debug( message, ...output ); break;
/*    case 'log:error' : console.error( ansi.error( message ), ...output ); break;// TBD */
/*    case 'log:fatal' :
      console.error( ansi.fatal( message ), ...output );
      const fatalErr = { Err, Error } = { Err: new Err(), Error: new Error(), ...data };
      break;// TBD */
    case 'log:info' : console.info( message, ...output ); break;
    case 'log:network' : console.info( ansi.network( message ), ...output ); break;
    case 'log:success' : console.log( ansi.success( message ), ...output ); break;
/*    case 'log:warn' : console.error( ansi.warn( message ), ...output ); break;// TBD */
    default : console.info( message, ...output );
  }
};
