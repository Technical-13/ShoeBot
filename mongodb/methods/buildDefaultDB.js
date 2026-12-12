const modData = { ext: 'js', name: 'buildDefaultDB', platform: 'methods', type: 'mongodb' };
const root = process.cwd();
const bot = require( root );
const { ansi, buildPath, config, e, fs, mongo, utils, z } = bot;
const { isDoc } = mongo;
const { getJSON, isPlainObject } = utils;
const { contacts, i18n } = z;
const botLangs = require( buildPath( { ...i18n, ext: 'js', name: 'getLanguages' } ).path )();
const { load, ver } = config.dbData;
//const sanitize = require( buildPath( { ...modData, name: 'dbSanitizer' } ).path );
const sanitize = require( buildPath( { ...modData, name: 'configSanitizer' } ).path );

/** Builds the default BotConfig document from current application configuration.
 * Sanitizes global platforms and personas, loads language metadata and contacts, and records configuration and contacts file timestamps and snapshots.
 * Missing or unreadable contacts data is logged by getJSON(); the builder continues with an empty contacts array.
 *
 * @returns { Object< string, * > } The default BotConfig document, or a diagnostic document if building fails.
 */
module.exports = () => {
  try {
    const platformDefaults = sanitize.platforms( config.Platforms );
//    const platformDefaults = sanitize.platforms( { mode: 'create', data: config.Platforms } );
    const contactData = ( getJSON( contacts.path ).Gurus || [] )
      .sort( ( a, b ) => a.ID - b.ID )
      .filter( c => Object.keys( isDoc( c ) ? c.toObject() : ( isPlainObject( c ) ? c : {} ) ).length );
    return {
      _id: load,
      Backup: {
        Config: {
          CachedString: JSON.stringify( config ),
          LastModifiedAt: fs.statSync( root + '/config.json' ).mtime,
        },
        Contacts: {
          CachedString: JSON.stringify( contactData ),
          LastModifiedAt: ( contactData.length ? fs.statSync( contacts.path ).mtime : e ),
        },
      },
      Contacts: contactData,
      Languages: botLangs,
      Name: config.Name,
      Personas: config.Personas.map( persona => sanitize.persona( persona, platformDefaults ) ),
      Platforms: platformDefaults,
      WebDash: ( config.WebDash ?? { Enabled: false } ),
      Verbosity: ( config.Verbosity ?? 5 ),
      Version: ver.BotConfig,
    };
  }
  catch ( builderError ) {
    console.log( ansi.warn( 'Failed to %s:\n%o' ), ansi.path( buildPath( modData ).path ), builderError );
    return {
      _id: 'Error',
      Backup: {
        Config: {
          CachedString: JSON.stringify( {
            stack: builderError.stack,
            string: builderError.toString(),
          } ),
          LastModifiedAt: new Date(),
        },
      },
      Name: 'Failed Default Database Build',
      Verbosity: 5,
      Version: new Date(),
    };
  }
}
