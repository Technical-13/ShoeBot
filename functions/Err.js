const nUtil = require( 'node:util' );
const utils = require( './utils.js' )();
const { buildPath, isPlainObject } = utils;
const modData = buildPath( { ext: 'js', name: 'Err', type: 'functions' } );

/** Determines whether a value is an accepted metadata container.
 *
 * Accepts plain objects, excluding null, arrays, built-in object types, and instances of custom classes.
 *
 * @param { * } m - The value to evaluate.
 * @returns { boolean } Whether the value is an accepted metadata container.
 */
const isMetadata = m => m !== null && typeof m === 'object' && ( Object.getPrototypeOf( m ) === Object.prototype );

/** Creates a plain-object snapshot of an Error and its available properties.
 *
 * Copies enumerable own properties and explicitly preserves the standard message, name, and stack properties. Also preserves code and requireStack when present.
 * Excludes errHistory to prevent recursively embedding previous history.
 *
 * @param { Error } rawData - The Error to snapshot.
 * @returns { Object< string, * > } A plain-object representation of the Error.
 */
const getRawErr = rawData => {
  const rawError = { ...rawData, message: rawData.message, name: rawData.name };
  if ( rawError.errHistory?.length && rawData.stack !== rawError.errHistory[ 0 ].stack ) { rawError.stack = rawData.stack; }
  delete rawError.errHistory;
  if ( rawData.code !== undefined ) { rawError.code = rawData.code; }
  if ( rawData.requireStack !== undefined ) { rawError.requireStack = rawData.requireStack; }
  if ( isPlainObject( rawError.errBot ) && !Object.keys( rawError.errBot ).length ) { delete rawError.errBot; }
  return rawError;
};

/** Retrieves the error history for a caught Error.
 *
 * Existing errHistory is copied when available. The incoming Error is always snapshotted and added before its previous history.
 *
 * @param { Error } caughtErr - The Error whose history is being retrieved.
 * @returns { Array< Object< string, * > > } The error history, with the newest record first.
 */
const getHistory = caughtErr => {
  const hist = Array.isArray( caughtErr.errHistory ) ? [ ...caughtErr.errHistory ] : [];
  hist.unshift( getRawErr( caughtErr ) );
  return hist;
};

/** Custom Error subclass supporting additional metadata and error history.
 *
 * The errHistory property stores an array of error records, with the newest record first. Each explicitly constructed Err contributes one record.
 * Incoming Errors are snapshotted before their existing history is incorporated.
 *
 * @class Err
 * @extends Error
 */
class Err extends Error {
/** Creates an instance of Err.
 *
 * @param { string | Object< string, * > } message - The error message or metadata container.
 *   If metadata is supplied without a message, the Error message is set to 'undefined'.
 * @param { Error | Object< string, * > } [ data = {} ] - Additional metadata, a previous Error, or both.
 *   A caughtErr property supplies a previous Error whose history is preserved, while an errBot property supplies additional errBot metadata.
 *
 * @throws { Error } If neither a "message" nor "data" metadata is provided.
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
      const errBot = {};
      if ( Object.values( data ).some( e => e instanceof Error ) ) {
        Object.entries( data ).forEach( ( [ key, entry ] ) => {
          if ( entry instanceof Error ) { errHistory = getHistory( entry ); }
          else if ( key === 'errBot' && isPlainObject( entry ) ) { Object.assign( errBot, entry ); }
          else { errBot[ key ] = entry; }
        } );
      }
      else { Object.assign( errBot, data ); }
      if ( Object.keys( errBot ).length ) { this.errBot = errBot; }
    }
    const thisErr = { message: message, name: 'Err', stack: this.stack };
    if ( this.errBot && Object.keys( this.errBot ).length ) { thisErr.errBot = this.errBot; }
    errHistory.unshift( thisErr );
    this.errHistory = errHistory;
  }
  [ nUtil.inspect.custom ]( depth, options, inspect ) { return inspect( this, { ...options, depth: 5, customInspect: false } ); }
}

module.exports = Err;
