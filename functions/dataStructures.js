const modData = { ext: 'js', name: 'dataStructures', type: 'functions' };
const m = require( 'mongoose' );

/** Loads the shared data structure helpers.
 *
 * @returns { {
 *   asBoolean: ( val: * ) => boolean,
 *   getMongoType: ( val: * ) => string | null,
 *   isMongoArray: ( val: * ) => boolean,
 *   isMongoDoc: ( val: * ) => boolean,
 *   isMongoDocArr: ( val: * ) => boolean,
 *   isMongoMap: ( val: * ) => boolean,
 *   isMongoModel: ( val: * ) => boolean,
 *   isMongoObjectId: ( val: * ) => boolean,
 *   isMongoSchema: ( val: * ) => boolean,
 *   isMongoSubDoc: ( val: * ) => boolean,
 *   isMongoType: ( val: * ) => boolean,
 *   isPlainObject: ( val: * ) => boolean,
 * } } An object containing the shared data structure helpers.
 */
module.exports = () => {
  return {
    asBoolean: val => {
      if ( typeof val === 'boolean' ) { return val; }
      if ( val === 0 || val === 1 ) { return !!val; }
      if ( typeof val === 'string' ) { val = val.trim().toLowerCase(); }
      if ( val === 'true' ) { return true; }
      if ( val === 'false' ) { return false; }
      return false;
    },
    getMongoType: val => {
      if ( val instanceof m.SchemaType ) { return val.instance || val.constructor.schemaName || val.constructor.name || null; }
      if ( typeof val === 'function' && ( val === m.SchemaType || val.prototype instanceof m.SchemaType ) ) { return val.schemaName || val.name || null; }
      return null;
    },
    isMongoArray: val => val instanceof m.Types.Array,
    isMongoDoc: val => val instanceof m.Document,
    isMongoDocArr: val => val instanceof m.Types.DocumentArray,
    isMongoMap: val => val instanceof m.Types.Map,
    isMongoModel: val => typeof val === 'function' && ( val === m.Model || val.prototype instanceof m.Model ),
    isMongoObjectId: val => val instanceof m.Types.ObjectId,
    isMongoSchema: val => val instanceof m.Schema,
    isMongoSubDoc: val => val instanceof m.Types.Subdocument,
    isMongoType: val => {
      if ( typeof val === 'function' ) { return val === m.SchemaType || val.prototype instanceof m.SchemaType; }
      return val instanceof m.SchemaType;
    },
    isPlainObject: val => {
      if ( val === null || typeof val !== 'object' ) { return false; }
      const proto = Object.getPrototypeOf( val );
      return proto === Object.prototype || proto === null;
    },
  };
};
