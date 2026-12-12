const modData = { ext: 'js', name: 'dbSanitizer', platform: 'methods', type: 'mongodb' };
const { isDeepStrictEqual } = require( 'node:util' );
const bot = require( process.cwd() );
const { ansi, buildPath, Err, fs, mongo, utils, z } = bot;
const modPath = ansi.path( buildPath( modData ).path );
const { isDoc } = mongo;
const { asBoolean, getJSON, isPlainObject } = utils;
const contactPath = z.contacts.path;

/** Recursively filters data using a field whitelist.
 *
 * Arrays are processed item by item, nested objects are filtered recursively, and fields marked `true` are copied without further filtering.
 *
 * @param { * } data The data to filter.
 * @param { Object<string, *> } fields The field whitelist defining the allowed structure.
 * @returns { * } The filtered data.
 */
const pick = ( data, fields ) => {
  if ( Array.isArray( data ) ) { return data.map( item => pick( item, fields ) ); }
  if ( !isPlainObject( data ) ) { return data; }
  return Object.fromEntries(
    Object.entries( fields )
      .filter( ( [ key ] ) => Object.prototype.hasOwnProperty.call( data, key ) )
      .map( ( [ key, rule ] ) => {
        if ( rule === true ) { return [ key, data[ key ] ]; }
        if ( Array.isArray( rule ) ) { return [ key, data[ key ].map( item => pick( item, rule[ 0 ] ) ) ]; }
        return [ key, pick( data[ key ], rule ) ];
      } )
  );
};

/** Logs a sanitation error with the module's path and relevant details.
 *
 * @param { string } reason The reason identifying the sanitation error.
 * @param { string } [ name ] The affected persona or platform name, when applicable.
 * @returns { void }
 */
const logError = ( reason, name ) => {
  switch ( reason ) {
    case 'notArrayPlatform' :
      console.log( ansi.caution( 'Platform data in %s was not an array for: %s' ), modPath, name );
      break;
    case 'notObjectPersona' :
      console.log( ansi.caution( 'Persona data in %s was not an object.' ), modPath );
      break;
    case 'notObjectPlatforms' :
      console.log( ansi.caution( 'Platforms data in %s was not an object.' ), modPath );
      break;
    case 'unknownMode' :
      console.log( ansi.caution( 'Unknown mode detected in %s: %s' ), modPath, name );
      break;
    case 'unknownPlatform' :
      console.log( ansi.caution( 'Unknown platform detected in %s: %s' ), modPath, name );
      break;
    default: throw new Err( 'Failed to sanitize database data.', { modPath: modPath, name: name, reason: reason } );
  }
};

const platformsPath = buildPath( { group: 'platforms', platform: 'methods', type: 'mongodb' } ).path;
const sanitize = { logError: logError, pick: pick, platform: {} };
const fileSet = fs.readdirSync( platformsPath, { withFileTypes: true } )
.filter( file => { if ( file.isFile() && file.name.endsWith( '.js' ) ) { return file; } } );
if ( !fileSet.length ) { console.log( ansi.caution( 'No platform definitions found in `%s` by: %s' ), ansi.path( platformsPath ), ansi.path( modPath ) ); }
else { fileSet.forEach( file => {
  const filename = ( file.name ? file.name.slice( 0, -3 ) : '' );
  if ( filename.toLowerCase() ) { sanitize.platform[ filename.toLowerCase() ] = require( platformsPath + '/' + file.name ); }
  else { console.log( ansi.caution( 'Found invalid file name `%s/%s` loading platform definitions in: %s' ), ansi.path( platformsPath ), ansi.bold( file.name ), ansi.path( modPath ) ); }
} ); }
bot.mongo.sanitize = sanitize;


/** Cleans the default platform configuration for persona inheritance.
 *
 * Clones the default platform configuration, then removes or resets properties that should not be inherited by personas.
 *
 * @param { Object } defaultData - The default platform configuration to clean.
 * @returns { Object } The cleaned platform configuration.
 */
const getCleanDefault = ( defaultData ) => {
  const dD = structuredClone( defaultData );
  dD.Discord?.forEach( d => {
    d.Activities = [ { 'type': 'Custom', 'name': 'It Is My First Time!!!' } ];
    delete d.ClientID;
    d.Ranks = { Owner: d.Ranks.Owner };
  } );
  return dD;
};

/** Merges defined configuration data into default configuration data.
 *
 * Recursively merges objects, merges object-array entries by index, and adds unique primitive-array values. Modifies and returns the default data object.
 *
 * @param { Object } definedData - The configuration data to merge.
 * @param { Object } defaultData - The default configuration to merge into.
 * @returns { Object } The merged configuration data.
 */
const mergeDefinedData = ( definedData, defaultData ) => {
  Object.entries( definedData ).forEach( ( [ key, value ] ) => {
    if ( isPlainObject( value ) ) { defaultData[ key ] = mergeDefinedData( value, isPlainObject( defaultData[ key ] ) ? defaultData[ key ] : {} ); }
    else if ( Array.isArray( value ) ) {
      const mergedArray = Array.isArray( defaultData[ key ] ) ? [ ...defaultData[ key ] ] : [];
      value.forEach( ( arrVal, i ) => {
        if ( isPlainObject( arrVal ) ) { mergedArray[ i ] = mergeDefinedData( arrVal, isPlainObject( mergedArray[ i ] ) ? mergedArray[ i ] : {} ); }
        else if ( mergedArray.indexOf( arrVal ) === -1 ) { mergedArray.push( arrVal ); }
      } );
      defaultData[ key ] = mergedArray;
    }
    else { defaultData[ key ] = value; }
  } );
  return defaultData;
};

/** Generates and caches a structured diff between two configuration values.
 *
 * @description
 * Recursively compares the previous and current values, identifying added, modified, and removed properties while preserving their original hierarchy.
 *
 * When corresponding values are both plain objects or both arrays, comparison continues recursively.
 * Arrays are compared by index. All other values are compared as complete values using isDeepStrictEqual().
 *
 * Added and modified values are stored in `modify` with their current values. Removed properties are stored in `remove` with `true` at each corresponding key or array index. Nested differences preserve the original object or array structure.
 *
 * The completed diff is cached in mongo.reconciled. Subsequent calls return the cached result without performing another comparison.
 *
 * @param { Object | Array } prev - The previous value to compare.
 * @param { Object | Array } curr - The current value to compare.
 *
 * @returns { Object } A diff envelope containing:
 *   - modify: An object or array containing added and modified values.
 *   - remove: An object or array identifying removed properties with `true` markers.
 */
const getDiffs = ( prev, curr ) => {
  if ( mongo.reconciled ) { return mongo.reconciled; }
  const getDiff = ( prev, curr ) => {
    const isArray = Array.isArray( prev ) && Array.isArray( curr );
    const isObject = isPlainObject( prev ) && isPlainObject( curr );
    if ( !isArray && !isObject ) { return curr; }
    const prevKeys = Object.keys( prev );
    const currKeys = Object.keys( curr );
    const diff = { modify: isArray ? [] : {}, remove: isArray ? [] : {} };
    const addKeys = currKeys.filter( key => !prevKeys.includes( key ) );
    addKeys.forEach( key => { diff.modify[ key ] = curr[ key ]; } );
    const cmnKeys = currKeys.filter( key => prevKeys.includes( key ) );
    cmnKeys.forEach( key => {
      const nested = getDiff( prev[ key ], curr[ key ] );
      if ( nested && nested.modify && Object.keys( nested.modify ).length ) { diff.modify[ key ] = nested.modify; }
      if ( nested && nested.remove && Object.keys( nested.remove ).length ) { diff.remove[ key ] = nested.remove; }
      if ( !nested || !nested.modify ) {
        if ( !isDeepStrictEqual( prev[ key ], curr[ key ] ) ) { diff.modify[ key ] = curr[ key ]; }
      }
    } );
    const remKeys = prevKeys.filter( kill => !currKeys.includes( kill ) );
    remKeys.forEach( kill => { diff.remove[ kill ] = true; } );
    return diff;
  };
  mongo.reconciled = getDiff( prev, curr );
  return mongo.reconciled;
};

/** Recursively removes properties identified by a hierarchical removal diff.
 *
 * @description
 * Converts Mongoose documents to plain objects before processing.
 *
 * Object properties marked with `true` are deleted. Array entries marked with `true` are replaced with `null` and filtered out after processing.
 *
 * Nested objects and arrays are processed recursively when the input and removal diff contain matching container types.
 * Values that do not match the diff structure are left unchanged.
 *
 * @param { Object | Array } input - The object or array to process.
 * @param { Object | Array } remove - The hierarchical removal diff.
 *
 * @returns { Object | Array } The processed object or array with the specified properties removed.
 */
const remDiffs = ( input, remove ) => {
  if ( isDoc( input ) ) { input = input.toObject(); }
  const doRemoval = ( res, rem ) => {
    if ( isDoc( res ) ) { res = res.toObject(); }
    const isArray = Array.isArray( res ) && Array.isArray( rem );
    const isObject = isPlainObject( res ) && isPlainObject( rem );
    if ( isArray || isObject ) { return remDiffs( res, rem ); }
    return res;
  };
  if ( isPlainObject( remove ) ) {
    Object.keys( remove ).forEach( key => {
      if ( remove[ key ] === true ) { delete input[ key ]; }
      else { input[ key ] = doRemoval( input[ key ], remove[ key ] ); }
    } );
  }
  else if ( Array.isArray( remove ) ) {
    remove.forEach( ( kill, index ) => {
      if ( kill === true ) { input[ index ] = null; }
      else { input[ index ] = doRemoval( input[ index ], kill ); }
    } );
    input = input.filter( k => k !== null );
  }
  return input;
};

/** Recursively adds or merges a hierarchical modification diff into an existing value.
 *
 * @description
 * Converts Mongoose documents to plain objects before processing.
 *
 * When corresponding values are both plain objects or both arrays, merging continues recursively.
 * All other values are replaced with the values from the modification diff.
 *
 * Arrays are merged by index. Sparse modification arrays are supported; indices not present in the diff are left unchanged.
 *
 * @param { Object | Array } result - The existing value to update.
 * @param { Object | Array } merge - The hierarchical modification diff.
 *
 * @returns { Object | Array } The updated value after applying the modifications.
 */
const mergeDiffs = ( result, merge ) => {
  if ( isDoc( result ) ) { result = result.toObject(); }
  const doMerge = ( res, mod ) => {
    if ( isDoc( res ) ) { res = res.toObject(); }
    const isArray = Array.isArray( res ) && Array.isArray( mod );
    const isObject = isPlainObject( res ) && isPlainObject( mod );
    if ( isArray || isObject ) { return mergeDiffs( res, mod ); }
    return mod;
  };
  if ( isPlainObject( merge ) ) { Object.keys( merge ).forEach( key => { result[ key ] = doMerge( result[ key ], merge[ key ] ); } ); }
  else if ( Array.isArray( merge ) ) { merge.forEach( ( value, index ) => { result[ index ] = doMerge( result[ index ], merge[ index ] ); } ); }
  return result;
};

/** Combines static and command-added contacts into a single array.
 *
 * @description
 * Retrieves the static contacts from contacts.json and sorts them by ID in ascending order.
 *
 * Contacts without an ID are treated as command-added contacts and appended after the static contacts, preserving their existing order.
 *
 * Filters out empty objects. Mongoose documents are converted to plain objects for the purpose of checking their properties; retained documents remain unchanged.
 *
 * @param { Array } data - The existing contacts to check for command-added contacts.
 *
 * @returns { Array } The sorted static contacts followed by non-empty command-added contacts.
 */
const contacts = ( data ) => {
  const jsonContacts = ( getJSON( contactPath ).Gurus || [] ).sort( ( a, b ) => a.ID - b.ID );
  const cmdContacts = data.filter( c => c.ID === undefined );
  return [ ...jsonContacts, ...cmdContacts ].filter( c => Object.keys( isDoc( c ) ? c.toObject() : ( isPlainObject( c ) ? c : {} ) ).length );
}

/** Sanitizes a new persona and its platform configuration.
 * Rejects non-plain-object persona data with a warning.
 * Coerces Enabled to a boolean, retains Name, and merges persona platform settings over a cleaned clone of the global platform defaults before platform sanitation.
 *
 * @param { Object } data The persona configuration to sanitize.
 * @param { Object } [ defaults ] The global platform configuration to inherit.
 * @returns { Object } The sanitized persona, or an empty object for invalid input.
 */
const persona = ( data, defaults ) => {
  if ( !isPlainObject( data ) ) { logError( 'notObjectPersona' ); return {}; }
  const defaultData = getCleanDefault( isPlainObject( defaults ) ? defaults : {} );
  const definedData = isPlainObject( data.Platforms ) ? data.Platforms : {};
  const platformData = mergeDefinedData( definedData, defaultData );
  return {
    Enabled: asBoolean( data.Enabled ),
    Name: data.Name,
    Platforms: platforms( { mode: 'create', data: platformData } ),
  };
};

/** Sanitizes a new configuration entries for a specific platform.
 *
 * Validates the platform data and dispatches it to the corresponding platform-specific sanitation handler.
 *
 * @param { string } name The platform name.
 * @param { Object[] } data The configuration entries for that platform.
 * @returns { Object[] } The sanitized platform configuration entries.
 */
const platform = ( name, data ) => {
  if ( !Array.isArray( data ) ) { logError( 'notArrayPlatform', name ); return []; }

/* TEMPORARY - THESE ARE KNOWN, JUST NOT READY //*/
  const tbdPlatforms = [ 'Discord', 'Facebook', 'GitHub', 'IRC', 'MediaWiki', 'TwitterX', 'XenForo' ];// TEMPORARY - THESE ARE KNOWN, JUST NOT READY
  if ( tbdPlatforms.indexOf( name ) !== -1 ) { name = 'TBD'; }// TEMPORARY - THESE ARE KNOWN, JUST NOT READY
/* TEMPORARY - THESE ARE KNOWN, JUST NOT READY //*/
  switch ( name ) {
//    case 'Discord': return sanitize.platform.discord( data );//Not going to stress about this yet - just throw it in the TBD bucket and circle back later.  Not needed right now for what I'm doing.
    case 'TBD': return [];/*// TEMPORARY - BELOW PLATFORMS ARE KNOWN, JUST NOT READY
    // case 'Facebook': return sanitize.platform.facebook( data );
    // case 'GitHub': return sanitize.platform.github( data );
    // case 'IRC': return sanitize.platform.irc( data );
    // case 'MediaWiki': return sanitize.platform.mediawiki( data );
    // case 'TwitterX': return sanitize.platform.twitterx( data );
    // case 'XenForo': return sanitize.platform.xenforo( data );//*/
    default: logError( 'unknownPlatform', name ); return [];
  }
};

/** Reconciles a configuration section being updated with its current configuration.
 *
 * @description
 * Retrieves the cached configuration diff or generates it if one does not exist.
 *
 * Applies removals first, then merges added and modified values into the resulting structure.
 *
 * @param { Object | Array } p - The existing value to reconcile.
 * @param { Object | Array } prev - The previous configuration value.
 * @param { Object | Array } curr - The current configuration value.
 * @param { string } key The top-level configuration section whose diff is applied.
 *
 * @returns { Object | Array } The reconciled value.
 */
const ps = ( p, prev, curr, key ) => {
  const diffs = ( mongo.reconciled || getDiffs( prev, curr ) );
  const sectionDiffs = { modify: diffs.modify[ key ] || {}, remove: diffs.remove[ key ] || {} };
  const stripped = remDiffs( p, sectionDiffs.remove );
  return mergeDiffs( stripped, sectionDiffs.modify );
};

const personas = ( p, prev, curr ) => { return ps( p, prev, curr, 'Personas' ); };

const platforms = ( platformData ) => {
  const { mode } = platformData;
  switch ( mode ) {
    case 'create':
      const { data } = platformData;
      if ( !isPlainObject( data ) ) { logError( 'notObjectPlatforms' ); return {}; }
      return Object.fromEntries( Object.entries( data ).map( ( [ name, entries ] ) => [ name, platform( name, entries ), ] ) );
      break;//Redundancy just to make sure it doesn't fall through even though it never should since both above options return
    case 'update':
      const { p, prev, curr } = platformData;
      return ps( p, prev, curr, 'Platforms' );
      break;//Redundancy just to make sure it doesn't fall through even though it never should since the above option returns
    default: logError( 'unknownMode', mode );
  }
};

module.exports = { contacts, persona, personas, platforms };