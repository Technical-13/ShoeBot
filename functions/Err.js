const utils = require( './utils.js' )();
const { buildPath, isPlainObject } = utils;
const modData = buildPath( { ext: 'js', name: 'Err', type: 'functions' } );

/** Determines whether a value is an accepted metadata container.
 *
 * Accepts arrays and plain objects, excluding null, built-in object types, and instances of custom classes.
 *
 * @param { * } m - The value to evaluate.
 * @returns { boolean } Whether the value is an accepted metadata container.
 */
const isMetadata = m => Array.isArray( m ) || ( m !== null && typeof m === 'object' && ( Object.getPrototypeOf( m ) === Object.prototype ) );

/** Custom Error subclass supporting additional metadata and error history.
 *
 * The errHistory property stores an array of error records, with the newest error first. Each record contains the metadata supplied for
 * that error, its botErr metadata object, and its message, name, and stack. Existing history from previous Error instances is preserved.
 *
 * @class Err
 * @extends Error
 */
class Err extends Error {
  /** Creates an instance of Err.
   *
   * @param { string | Object< string, * > } msg - The error message or metadata object.
   *   If metadata is supplied without a message, the Error message is set to 'undefined'.
   * @param { Object< string, * > } [ data = {} ] - Additional metadata or a previous error to include in the error history.
   *   Existing botErr history is preserved, and the incoming data object may be mutated.
   *
   * @throws { Error } If neither a message nor metadata is provided.
   */
  constructor( msg, data = {} ) {
    if ( arguments.length === 0 ) { throw new Error( 'ERROR! "' + modData.path + '" requires a {string} message or {Object} metadata.' ); }
    if ( arguments.length === 1 && isMetadata( msg ) ) {
      data = msg;
      msg = 'undefined';
    }
    super( msg );
    let errHistory = [];
    if ( data instanceof Error ) {
      if ( Array.isArray( data.errHistory ) && data.errHistory.length ) {
        errHistory = [ ...data.errHistory ];
        delete data.errHistory;
      }
    }
    else if ( isPlainObject( data ) ) {
      if ( Object.values( data ).some( e => e instanceof Error ) ) {
        let newBotErr = {};
        Object.entries( data ).forEach( ( [ key, entry ] ) => {
          if ( entry instanceof Error ) {
            if ( Array.isArray( entry.errHistory ) && entry.errHistory.length ) {
              errHistory = [ ...entry.errHistory ];
              delete entry.errHistory;
            }
          }
          else {
            if ( key === 'botErr' ) { newBotErr = { ...entry }; }
            else { newBotErr[ key ] = entry; }
          }
        } );
        data.botErr = newBotErr;
      }
      else { data.botErr = { ...data }; }
    }
    const thisErr = { botErr: data.botErr || {}, errMsg: msg, message: this.message ?? msg, name: this.name, stack: this.stack };
    this.botErr = thisErr.botErr;
    errHistory.unshift( thisErr );
    this.errHistory = errHistory;
  }
}

module.exports = Err;
