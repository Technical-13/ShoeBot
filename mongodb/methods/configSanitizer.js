const modData = { ext: 'js', name: 'configSanitizer', platform: 'methods', type: 'mongodb' };
const bot = require( process.cwd() );
const { ansi, buildPath, utils } = bot;
const { asBoolean, isPlainObject } = utils;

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
      console.log( ansi.caution( 'Platform data in %s was not an array for: %s' ), buildPath( modData ).path, name );
      break;
    case 'notObjectPersona' :
      console.log( ansi.caution( 'Persona data in %s was not an object.' ), buildPath( modData ).path );
      break;
    case 'notObjectPlatforms' :
      console.log( ansi.caution( 'Platforms data in %s was not an object.' ), buildPath( modData ).path );
      break;
    case 'unknown' :
      console.log( ansi.caution( 'Unknown platform detected in %s: %s' ), buildPath( modData ).path, name );
      break;
  }
};

bot.mongo.sanitizer = { logError: logError, pick: pick };

/** Field whitelist for Discord Blacklist and Whitelist entries.
 *
 * Defines the fields retained when sanitizing individual Discord list entries.
 * The sanitizer adds `Locked: true` to each retained entry afterward.
 *
 * @type { Object<string, boolean> }
 */
const discordList = {
  Type: true,
  UserID: true,
  Username: true,
};

/** Field whitelist for Discord rank entries.
 *
 * Defines the fields retained when sanitizing individual Discord rank entries, including the assigned Role and the associated user information.
 *
 * @type { Object<string, boolean> }
 */
const discordRank = {
  Role: true,
  Type: true,
  UserID: true,
  Username: true,
};

/** Sanitizes Discord platform configuration data.
 *
 * Filters Discord entries against the supported field definitions and marks configuration-defined Blacklist and Whitelist entries as locked.
 *
 * @param { Object[] } data The Discord configuration entries to sanitize.
 * @returns { Object[] } The sanitized Discord configuration entries.
 */
const discord = data => {
  const result = pick( data, {
    Blacklist: [ discordList ],
    ClientID: true,
    DevGuildID: true,
    Ranks: {
      CoOwners: [ discordRank ],
      Moderators: [ discordRank ],
      Owner: discordRank,
      VIPs: [ discordRank ],
    },
    Prefix: true,
    Whitelist: [ discordList ],
  } );
  result.forEach( entry => {
    entry.Blacklist?.forEach( list => { list.Locked = true; } );
    entry.Whitelist?.forEach( list => { list.Locked = true; } );
  } );
  return result;
};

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

/** Sanitizes a persona and its platform configuration.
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
    Platforms: platforms( platformData ),
  };
};

/** Sanitizes the platform configurations for a persona or the bot.
 *
 * Iterates through the supplied platform entries and delegates sanitation to the appropriate platform handler.
 *
 * @param { Object<string, Object[]> } data The platform configurations to sanitize.
 * @returns { Object<string, Object[]> } The sanitized platform configurations.
 */
const platforms = data => {
  if ( !isPlainObject( data ) ) { logError( 'notObjectPlatforms' ); return {}; }
  return Object.fromEntries(
    Object.entries( data ).map( ( [ name, entries ] ) => [ name, platform( name, entries ), ] )
  );
};

/** Sanitizes configuration entries for a specific platform.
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
  const tbdPlatforms = [ 'Facebook', 'GitHub', 'IRC', 'MediaWiki', 'TwitterX', 'XenForo' ];// TEMPORARY - THESE ARE KNOWN, JUST NOT READY
  if ( tbdPlatforms.indexOf( name ) !== -1 ) { name = 'TBD'; }// TEMPORARY - THESE ARE KNOWN, JUST NOT READY
/* TEMPORARY - THESE ARE KNOWN, JUST NOT READY //*/
  switch ( name ) {
    case 'Discord': return discord( data );
    case 'TBD': return [];// TEMPORARY - BELOW PLATFORMS ARE KNOWN, JUST NOT READY
    // case 'Facebook': return facebook( data );
    // case 'GitHub': return github( data );
    // case 'IRC': return irc( data );
    // case 'MediaWiki': return mediawiki( data );
    // case 'TwitterX': return twitterX( data );
    // case 'XenForo': return xenforo( data );
    default: logError( 'unknown', name ); return [];
  }
};

module.exports = { persona, platforms, platform };
