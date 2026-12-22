const modData = { ext: 'js', name: 'dataStructures', type: 'functions' };

/** Shared helpers for identifying, inspecting, and normalizing data structures.
 *
 * @module dataStructures
 *
 * @description
 *   Vanilla/Environment type checkers
 * @property { Function } isNativeJS - Checks whether a value is a native JavaScript structure.
 * @property { Function } isNodeEnv - Checks whether a value is a Node.js process.env object.
 * @property { Function } isNodeJS - Checks whether a value is a Node.js structure.
 * @property { Function } isPlainObject - Checks whether a value is a plain object.
 * @property { Function } isFSOptions - Checks whether a value is a valid fs option object/string.
 *
 *   Vanilla/Environment type converters
 * @property { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 * @property { Function } asInteger - Converts a supported integer-like value to a integer.
 * @property { Function } asNonFinite - Converts a supported non-finite-like value to its Number representation.
 *
 *   MongoDB/Mongoose structures
 * @property { Function } isDbDoc - Checks whether a value is a Mongoose document.
 * @property { Function } isDbObjectId - Checks whether a value is a Mongoose ObjectId.
 * @property { Function } isDbSchemaType - Checks whether a value is a Mongoose SchemaType.
 * @property { Function } isDbBSON - Checks whether a value is a representation of a Mongoose BSON value.
 * @property { Function } isDbInstance - Checks whether a value is a Mongoose Class instance.
 * @property { Function } isDbTypes - Checks whether a value is an instance of a Mongoose Types class.
 * @property { Function } isDbStructure - Checks whether a value is a MongoDB structure.
 * @property { Function } getDbType - Gets the Mongoose type name represented by a schema type or constructor.
 *
 *   Generic type name getter
 * @property { Function } getType - Gets the type name of a passed in structure.
 *
 */
const buildPath = require( './Utilities/buildPath.js' );

/* Vanilla/Environment type checkers */
/** Checks whether a value is a native JavaScript structure.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a native JavaScript structure.
 */
const isNativeJS = val => {
  if ( val === null || typeof val !== 'object' ) { return true; }
  if ( isNodeEnv( val ) ) { return false; }
  if ( isPlainObject( val ) ) { return true; }
  const nativePrototypes = [ Array.prototype, Date.prototype, Map.prototype, RegExp.prototype, Set.prototype ];
  return nativePrototypes.includes( Object.getPrototypeOf( val ) );
};

/** Checks whether a value is a Node.js process.env object.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Node.js structure.
 */
const isNodeEnv = val => { return val === process.env; }

/** Checks whether a value is a Node.js specific structure.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Node.js structure.
 */
const { EventEmitter } = require( 'events' ), { Stats } = require( 'fs' );
const timer = setTimeout( () => {}, 0 ), Timeout = timer.constructor; clearTimeout( timer );
const isNodeJS = val => {
  if ( val === null || typeof val !== 'object' ) { return false; }
  if ( Buffer.isBuffer( val ) || isNodeEnv( val ) || val === process ) { return true; }
  if ( val instanceof EventEmitter || val instanceof Stats || val instanceof Timeout ) { return true; }
  return false;
};

/** Checks whether a value is a plain object.
 *
 * Mongoose documents and other objects with custom prototypes are excluded.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a plain object.
 */
const isPlainObject = val => {
  if ( val === null || typeof val !== 'object' ) { return false; }
  const proto = Object.getPrototypeOf( val );
  return proto === Object.prototype || proto === null;
};

/** Checks whether a value is a valid fs option object/string.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a valid fs option object/string.
 */
const fsOptionKeys = new Set( [ 'encoding', 'flag', 'signal' ] );
const isFSOptions = val => {
  if ( typeof val === 'string' ) { return Buffer.isEncoding( val ); }
  if ( val === null || typeof val !== 'object' || Array.isArray( val ) ) { return false; }
  const proto = Object.getPrototypeOf( val );
  if ( proto !== Object.prototype && proto !== null ) { return false; }
  const keys = Object.keys( val );
  if ( keys.length === 0 ) { return false; }
  if ( !keys.every( k => fsOptionKeys.has( k ) ) ) { return false; }
  if ( val.encoding != null && ( typeof val.encoding !== 'string' || !Buffer.isEncoding( val.encoding ) ) ) { return false; }
  if ( val.flag !== undefined && typeof val.flag !== 'string' ) { return false; }
  if ( val.signal !== undefined && !( val.signal instanceof AbortSignal ) ) { return false; }
  return true;
};

/* Vanilla/Environment type converters */
/** Converts a supported boolean-like value to a boolean.
 *
 * @param { * } val - The value to convert.
 * @returns { boolean } The converted boolean; unsupported values return false.
 */
const asBoolean = val => {
  if ( typeof val === 'boolean' ) { return val; }
  if ( val === 0 || val === 1 ) { return !!val; }
  if ( typeof val === 'string' ) { val = val.trim().toLowerCase(); }
  if ( val === 'true' ) { return true; }
  if ( val === 'false' ) { return false; }
  return false;
};

/** Converts a supported integer-like value to a integer.
 *
 * @param { * } val - The value to convert.
 * @returns { integer } The converted integer; unsupported values return null.
 */
const asInteger = val => {
  if ( Number.isSafeInteger( val ) ) { return val; }
  if ( typeof val !== 'boolean' && typeof val !== 'number' && typeof val !== 'string' ) { return null; }
  if ( typeof val === 'string' && val.trim() === '' ) { return null; }
  const num = Number( val );
  if ( !Number.isFinite( num ) ) { return null; }
  const integer = Math.trunc( num );
  return Number.isSafeInteger( integer ) ? integer : null;
};

/** Converts a supported non-finite-like value to its Number representation.
 *
 * @param { * } val - The value to convert.
 * @returns { integer } The converted Number; unsupported values return null.
 */
const asNonFinite = val => {
  if ( typeof val !== 'number' && typeof val !== 'string' ) { return null; }
  if ( typeof val === 'string' && val.trim() === '' ) { return null; }
  const num = Number( val );
  if ( Number.isNaN( num ) && val !== 'NaN' && !Number.isNaN( val ) ) { return null; }
  return !Number.isFinite( num ) ? num : null;
};

/* MongoDB/Mongoose structures */
const isDb = require( buildPath( { ...modData, name: 'isDb', platform: 'libStructures' } ).path );
const { isDbStructure, getDbType } = isDb;

/* Generic type name getter */
/** Gets the type name of a passed in structure.
 *
 * @param { * } val - The value to inspect.
 * @returns { string } The JavaScript type name.
 */
const getType = val => {
//  if ( isDjsStructure( val ) ) { return 'Discord:' + getDjsType( val ); }
  if ( isDbStructure( val ) ) { return 'Mongoose:' + getDbType( val ); }
  const defaultName = Object.prototype.toString.call( val ).slice( 8, -1 );
  if ( isNodeJS( val ) ) { return 'Node:' + ( isNodeEnv( val ) ? 'ProcessEnv' : val.constructor?.name || defaultName ); }
  if ( isNativeJS( val ) ) { return 'JavaScript:' + defaultName; }
  return 'Unknown:' + defaultName;
};

const VEcheckers = { isNativeJS, isNodeJS, isPlainObject, isFSOptions };
const VEconverters = { asBoolean, asInteger, asNonFinite };
module.exports = { ...VEcheckers, ...VEconverters, ...isDb, getType };
