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

/** Creates a plain-object snapshot of an Error and its available properties.
 *
 * Copies enumerable own properties and explicitly preserves the standard message, name, and stack properties. Also preserves code and
 * requireStack when present.
 *
 * @param { Error } rawData - The Error to snapshot.
 * @returns { Object< string, * > } A plain-object representation of the Error.
 */
const getRawErr = rawData => {
  const rawError = { ...rawData, message: rawData.message, name: rawData.name, stack: rawData.stack };
  if ( rawData.code ) { rawError.code = rawData.code; }
  if ( rawData.requireStack ) { rawError.requireStack = rawData.requireStack; }
  return rawError;
};

/** Retrieves or creates the error history for a caught Error.
 *
 * Existing errHistory is copied when available. Existing Err instances retain their history as-is, while other Error instances receive
 * a new snapshot at the beginning of their history. The incoming Error may be mutated when its existing errHistory is removed.
 *
 * @param { Error } caughtErr - The Error whose history is being retrieved.
 * @returns { Array< Object< string, * > > } The error history, with the newest record first.
 */
const getHistory = caughtErr => {
  let hist = [];
  if ( Array.isArray( caughtErr.errHistory ) ) {
    hist = [ ...caughtErr.errHistory ];
    if ( !( caughtErr instanceof Err ) ) {
      caughtErr.errType = caughtErr.name;
      delete caughtErr.errHistory;
      hist.unshift( getRawErr( caughtErr ) );
    }
  }
  else { hist = [ getRawErr( caughtErr ) ]; }
  return hist;
};

/** Custom Error subclass supporting additional metadata and error history.
 *
 * The errHistory property stores an array of error records, with the newest record first. Each record preserves the
 * metadata and Error properties collected for that stage. Existing history from previous Err instances is preserved.
 *
 * @class Err
 * @extends Error
 */
class Err extends Error {
/** Creates an instance of Err.
 *
 * @param { string | Array | Object< string, * > } message - The error message or metadata container.
 *   If metadata is supplied without a message, the Error message is set to 'undefined'.
 * @param { Error | Object< string, * > } [ data = {} ] - Additional metadata, a previous Error, or both.
 *   A caughtErr property supplies a previous Error whose history is preserved, while a botErr property supplies additional botErr
 *   metadata. The incoming data or Error may be mutated.
 *
 * @throws { Error } If neither a message nor metadata is provided.
 */
  constructor( message, data = {} ) {
    if ( arguments.length === 0 ) { throw new Error( 'ERROR! "' + modData.path + '" requires a message {string} or metadata {Object}.' ); }
    if ( arguments.length === 1 && isMetadata( message ) ) {
      data = message;
      message = 'undefined';
    }
    super( message );
    let errHistory = [];
    if ( data instanceof Error ) { errHistory = getHistory( data ); }
    else if ( isPlainObject( data ) ) {
      if ( Object.values( data ).some( e => e instanceof Error ) ) {
        Object.entries( data ).forEach( ( [ key, entry ] ) => {
          if ( key === 'caughtErr' && entry instanceof Error ) { errHistory = getHistory( entry ); }
          else if ( key === 'errBot' && isPlainObject( entry ) ) {
            if ( !this.errBot ) { this.errBot = {}; }
            this.errBot = { ...this.errBot, ...entry };
          }
          else {
            if ( !this.errBot ) { this.errBot = {}; }
            this.errBot[ key ] = entry;
          }
        } );
      }
      else {
        if ( !this.errBot ) { this.errBot = {}; }
        this.errBot = { ...data };
      }
    }
    const thisErr = { errType: ( caughtErr instanceof Err ? 'Err' : this.name ), message: message, name: this.name, stack: this.stack };
    errHistory.unshift( thisErr );
    this.errHistory = errHistory;
  }
}

module.exports = Err;
