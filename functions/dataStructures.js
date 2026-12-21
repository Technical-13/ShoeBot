const modData = { ext: 'js', name: 'dataStructures', type: 'functions' };

/** Shared helpers for identifying, inspecting, and normalizing data structures.
 *
 * @module dataStructures
 *
 * @description-group: Vanilla type checkers
 *   @property { Function } isPlainObject - Checks whether a value is a plain object.
 *   @property { Function } isFSOptions - Checks whether a value is a valid fs option object/string.
 *
 * @description-group: Vanilla type converters
 *   @property { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 *
 * @description-group: MongoDB/Mongoose structures
 * @description-sub-group: MongoDB/Mongoose specific checkers
 *   @property { Function } isDbDoc - Checks whether a value is a Mongoose document.
 *   @property { Function } isDbObjectId - Checks whether a value is a Mongoose ObjectId.
 *   @property { Function } isDbSchemaType - Checks whether a value is a Mongoose SchemaType.
 *
 * @description-sub-group: MongoDB/Mongoose generic checker
 *   @property { Function } isDbBSON - Checks whether a value is a representation of a Mongoose BSON value.
 *   @property { Function } isDbInstance - Checks whether a value is a Mongoose Class instance.
 *   @property { Function } isDbTypes - Checks whether a value is an instance of a Mongoose Types class.
 *   @property { Function } isDbStructure - Checks whether a value is a MongoDB structure.
 *
 * @description-sub-group: MongoDB/Mongoose constructor/instance/structure name getter
 *   @property { Function } getDbType - Gets the Mongoose type name represented by a schema type or constructor.
 */

/* Vanilla type checkers */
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

/* Vanilla type converters */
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

/* MongoDB/Mongoose structures */
const m = require( 'mongoose' );

/* MongoDB/Mongoose specific checkers */
/** Checks whether a value is a Mongoose document.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose document.
 */
const isDbDoc = val => { return val instanceof m.Document; };

/** Checks whether a value is a Mongoose ObjectId.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose ObjectId.
 */
const isDbObjectId = val => { return val instanceof m.Types.ObjectId; };

/** Checks whether a value is a Mongoose SchemaType.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is a Mongoose SchemaType.
 */
const isDbSchemaType = val => { return val instanceof m.SchemaType; };

/* MongoDB/Mongoose generic checkers */
/** Checks whether a value is a MongoDB BSON value.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is associated with a MongoDB BSON value.
 */
const isDbBSON = val => {
  const { Binary, Code, DBRef, Decimal128, Double, Int32, Long, MaxKey, MinKey, ObjectId, BSONRegExp, BSONSymbol, Timestamp } = m.mongo;
  const mongoTypes = [ Binary, Code, DBRef, Decimal128, Double, Int32, Long, MaxKey, MinKey, ObjectId, BSONRegExp, BSONSymbol, Timestamp ];
  return mongoTypes.some( mongoType => typeof mongoType === 'function' && val instanceof mongoType );
};

/** Checks whether a value is a MongoDB Class instance.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is associated with a MongoDB Class instance.
 */
const isDbInstance = val => {
  const mongoClasses = [ m.Aggregate, m.Collection, m.Connection, m.Document, m.Error, m.Mongoose, m.Query, m.Schema, m.SchemaType, m.VirtualType ];
  return mongoClasses.some( mongoClass => val instanceof mongoClass );
};

/** Checks whether a value is an instance of a Mongoose Types class.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is associated with a MongoDB Types.
 */
const isDbTypes = val => {
  const mT = m.Types;
  const mongoTypes = [ mT.Array, mT.DocumentArray, mT.Map, mT.ObjectId, mT.Subdocument ];
  return mongoTypes.some( mongoType => val instanceof mongoType );
};

/** Checks whether a value is a Mongoose or MongoDB structure.
 *
 * @param { * } val - The value to inspect.
 * @returns { boolean } Whether the value is associated with MongoDB.
 */
const isDbStructure = val => {
  const type = typeof val;
  if ( val === null || ( type !== 'object' && type !== 'function' ) ) { return false; }
  if ( isDbBSON( val ) || isDbInstance( val ) || isDbTypes( val ) ) { return true; }
  return false;
};

/* MongoDB/Mongoose constructor/instance/structure name getter */
/** Gets the Mongoose type name represented by a schema type or constructor.
 *
 * @param { * } val - The schema type or constructor to inspect.
 * @returns { string | null } The Mongoose type name, or null if unsupported.
 */
const getDbType = val => {
  if ( !isDbStructure( val ) ) { return null; }
  if ( isDbSchemaType( val ) ) { return val.instance || val.constructor.name || null; }
  return val.constructor.name || null;
};

const isDb = { isDbDoc, isDbObjectId, isDbSchemaType, isDbBSON, isDbInstance, isDbTypes, isDbStructure };
module.exports = { isPlainObject, isFSOptions, asBoolean, ...isDb, getDbType };
