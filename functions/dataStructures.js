const modData = { ext: 'js', name: 'dataStructures', type: 'functions' };

/** Shared helpers for identifying, inspecting, and normalizing data structures.
 *
 * @module dataStructures
 *
 * @property { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 * @property { Function } getMongoType - Gets the Mongoose type name represented by a schema type or constructor.
 * @property { Function } isFSOptions - Checks whether a value is a valid fs option object/string.
 * @property { Function } isMongoArray - Checks whether a value is a Mongoose array.
 * @property { Function } isMongoDoc - Checks whether a value is a Mongoose document.
 * @property { Function } isMongoDocArr - Checks whether a value is a Mongoose document array.
 * @property { Function } isMongoMap - Checks whether a value is a Mongoose map.
 * @property { Function } isMongoModel - Checks whether a value is a Mongoose model constructor.
 * @property { Function } isMongoObjectId - Checks whether a value is a Mongoose ObjectId.
 * @property { Function } isMongoSchema - Checks whether a value is a Mongoose schema.
 * @property { Function } isMongoSubDoc - Checks whether a value is a Mongoose subdocument.
 * @property { Function } isMongoType - Checks whether a value is a Mongoose schema type or constructor.
 * @property { Function } isPlainObject - Checks whether a value is a plain object.
 */
const m = require( 'mongoose' );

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

/** Gets the Mongoose type name represented by a schema type or constructor.
 *
 * @param { * } val - The schema type or constructor to inspect.
 * @returns { string | null } The Mongoose type name, or null if unsupported.
 */
const getMongoType = val => {
  if ( val instanceof m.SchemaType ) { return val.instance || val.constructor.schemaName || val.constructor.name || null; }
  if ( typeof val === 'function' && ( val === m.SchemaType || val.prototype instanceof m.SchemaType ) ) { return val.schemaName || val.name || null; }
  return null;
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

/** Checks whether a value is a Mongoose array.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose array.
 */
const isMongoArray = val => { return val instanceof m.Types.Array; };

/** Checks whether a value is a Mongoose document.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose document.
 */
const isMongoDoc = val => { return val instanceof m.Document; };

/** Checks whether a value is a Mongoose document array.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose document array.
 */
const isMongoDocArr = val => { return val instanceof m.Types.DocumentArray; };

/** Checks whether a value is a Mongoose map.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose map.
 */
const isMongoMap = val => { return val instanceof m.Types.Map; };

/** Checks whether a value is a Mongoose model constructor.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose model constructor.
 */
const isMongoModel = val => { return typeof val === 'function' && ( val === m.Model || val.prototype instanceof m.Model ); };

/** Checks whether a value is a Mongoose ObjectId.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose ObjectId.
 */
const isMongoObjectId = val => { return val instanceof m.Types.ObjectId; };

/** Checks whether a value is a Mongoose schema.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose schema.
 */
const isMongoSchema = val => { return val instanceof m.Schema; };

/** Checks whether a value is a Mongoose subdocument.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose subdocument.
 */
const isMongoSubDoc = val => { return val instanceof m.Types.Subdocument; };

/** Checks whether a value is a Mongoose schema type or constructor.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose schema type or constructor.
 */
const isMongoType = val => {
  if ( typeof val === 'function' ) { return val === m.SchemaType || val.prototype instanceof m.SchemaType; };
  return val instanceof m.SchemaType;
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

const isMongo = { isMongoArray, isMongoDoc, isMongoDocArr, isMongoMap, isMongoModel, isMongoObjectId, isMongoSchema, isMongoSubDoc, isMongoType };
module.exports = { asBoolean, getMongoType, isFSOptions, ...isMongo, isPlainObject };
