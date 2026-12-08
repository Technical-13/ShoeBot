const modData = { ext: 'js', name: 'getBotDB', platform: 'methods', type: 'mongodb' };
const bot = require( process.cwd() );
const { buildPath, chalk, config, env, Err, z } = bot;
const { i18n } = z;
const botLangs = require( buildPath( { ...i18n, ext: 'js', name: 'getLanguages' } ).path )();
const botConfig = require( buildPath( { ...modData, group: 'Bot', name: 'BotConfig', platform: 'models' } ).path );
const { limit, load, loadForcedCreate, ver } = config.dbData;
const newBotConfig = require( buildPath( { ...modData, name: 'buildDefaultDB' } ).path )();
const updateBotDB = require( buildPath( { ...modData, name: 'updateBotDB' } ).path );

/** Creates a new BotConfig entry in the database.
 * @param { Object } createBotConfig - The BotConfig configuration to create.
 * @returns { Promise< Object > } The supplied BotConfig configuration.
 * @throws { Err } If the database creation fails.
 */
const createBotDB = async ( createBotConfig ) => {
  return await botConfig.create( createBotConfig )
    .then( initSuccess => {// log success to console and also send it to stderr for future logging then return createBotConfig. } )
      console.log( chalk.bold.greenBright( 'Bot configuration initialized in my database.' ) );
      console.warn( chalk.bold.greenBright( 'Bot configuration initialized in my database:\n\t%o' ), initSuccess );
      return createBotConfig;
    } )
    .catch( initError => {// log error to console then throw new Err() } );
      const errMsg = 'Error attempting to initialize bot configuration in my database:';
      console.log( chalk.bold.cyan.inverse( errMsg ) );
      throw new Err( errMsg, { caughtErr: initError, errBot: { create: createBotConfig, wasCaught: true } } );
    } );
};

/** Updates an existing BotConfig entry when its configuration has changed.
 * @param { String } loadBot - The `_id` of the BotConfig entry to update.
 * @param { String[] } [botIDs] - Existing BotConfig IDs, included in error details if the requested entry cannot be found.
 * @returns { Promise< Object > } The existing or updated BotConfig document.
 * @throws { Err } If the requested entry cannot be found, an update fails, or an error configuration is created.
 */
const updateBotConfig = async ( loadBot, botIDs ) => {
  if ( loadForcedCreate ) { console.info( 'Ignoring unnecessary `loadForcedCreate` setting.' ); }
  const currConfig = await botConfig.findById( loadBot );
  if ( !currConfig ) {// log error to console then throw new Err() }
    const errMsg = 'Error attempting to update the core bot configuration in my database, `' + loadBot + '` DB entry not found.';
    console.log( chalk.bold.cyan.inverse( errMsg ) );
    throw new Err( errMsg, { ids: botIDs, loadBot: loadBot, wasCaught: true } );
  }
  else {// log success to console and also send it to stderr for future logging. }
    console.log( chalk.bold.greenBright( 'I found matching "%s" configuration in my database.' ), loadBot );
    console.warn( chalk.bold.greenBright( 'I found matching "%s" configuration in my database:\n\t%o' ), loadBot, currConfig );
  }
  if ( currConfig.Backup.Config.LastModifiedAt.getTime() === botLangs[ 0 ].LastUpdatedOn.getTime() ) {// log success to console and also send it to stderr for future logging. }
    console.log( chalk.bold.greenBright( 'Bot config.json last modified time unchanged since last DB update.' ) );
    console.warn( chalk.bold.greenBright( 'Bot config.json last modified time unchanged since last DB update.' ) );
    return currConfig;
  }
  const updatedBotConfig = updateBotDB( currConfig, { ...newBotConfig, _id: loadBot }, botIDs );
  if ( updatedBotConfig._id !== loadBot ) {// log error to console then throw new Err() }
    const errDB = await createBotDB( updatedBotConfig );
    const errMsg = 'Encountered an error updating core bot configuration and created an `Error` DB entry.';
    throw new Err( errMsg, { caughtErr: errDB, errBot: { loadBot: loadBot, updatedBotConfig: updatedBotConfig, wasCaught: true } } );
  }
  else {// log success to console and also send it to stderr for future logging. }
    console.log( chalk.bold.greenBright( 'Received a valid updateBotDB() response for %s.' ), loadBot );
    console.warn( chalk.bold.greenBright( 'Received a valid updateBotDB() response for %s:\n\t%o' ), loadBot, updatedBotConfig );
  }
  return await botConfig.updateOne( { _id: loadBot }, updatedBotConfig, { upsert: true, runValidators: true } )
    .then( updateSuccess => {// log success to console and also send it to stderr for future logging then return updatedBotConfig. }
      console.log( chalk.bold.greenBright( 'Bot configuration updated in my database.' ) );
      console.warn( chalk.bold.greenBright( 'Bot configuration updated in my database:\n\t%o' ), updateSuccess );
      return updatedBotConfig;
    } )
    .catch( updateError => {// log error to console then throw new Err() }
      const errMsg = 'Error attempting to update the core bot configuration in my database:';
      console.log( chalk.bold.cyan.inverse( errMsg ) );
      throw new Err( errMsg, { caughtErr: updateError, errBot: { updateOne: [ { _id: loadBot }, updatedBotConfig, { upsert: true, runValidators: true } ], wasCaught: true } } );
    } );
};

/** Retrieves, updates, or initializes the configured BotConfig entry.
 * Finds the requested database ID, falls back to a unique case-insensitive match when permitted, or creates a new entry when no suitable match exists.
 *
 * @returns { Promise< Object > } The existing, updated, or newly created BotConfig configuration.
 * @throws { Err } If database initialization or persistence fails.
 */
module.exports = async () => {
  try {
    const botIDs = await botConfig.distinct( '_id' );
    if ( botIDs.length > limit ) {
      console.log( chalk.yellow( 'Warning: The BotConfig DB Table exceeds the expected limit of %s entries: %o\nPlease either remove %s entr%s from the table or increase the `dbData.limit` in `config.json` to `"limit": %d,`.' ), chalk.bold( limit ), botIDs, ( botIDs.length - limit ), ( botIDs.length - limit === 1 ? 'y' : 'ies' ), botIDs.length );
    }
    if ( botIDs.indexOf( load ) !== -1 ) { return await updateBotConfig( load, botIDs ); }
    const likeIDs = [];
    botIDs.forEach( id => { if ( id.toUpperCase() === load.toUpperCase() ) { likeIDs.push( id ); } } );
    if ( likeIDs.length > 1 && !loadForcedCreate ) {
      throw new Err( 'No exact match for `' + load + '` and too many case insensitive similar matches. Aborting initialization.', { botIDs: botIDs, likeIDs: likeIDs, wasCaught: true } );
    }
    if ( likeIDs.length === 1 && !loadForcedCreate ) {
      console.log( chalk.yellow( 'Loading `%s` in lieu of `%s`.\nPlease check `config.json` `dbData.load` and fix it or…\n…if you intentionally want two DB entries with only a case difference, change:\n\t`"load": "%s",`\nto:\n\t`"load": "%s", "loadForcedCreate": true,`' ), likeIDs[ 0 ], load, load, load );
      return await updateBotConfig( likeIDs[ 0 ], botIDs );
    }
    if ( botIDs.length === limit ) {
      console.log( chalk.yellow( 'Notice: Creating this %s entry in the BotConfig DB Table exceeds the expected limit of %s entries: %o\nPlease either remove an entry from the table or increase the `dbData.limit` in `config.json` to `"limit": %d,`.'), chalk.bold( load ), chalk.bold( limit ), botIDs, ( limit + 1 ) );
    }
    console.log( 'Initializing bot "load: %s" in database...', load );
    return await createBotDB( newBotConfig );
  }
  catch ( errObject ) {
    if ( !errObject.errBot?.wasCaught ) {
      console.log( chalk.redBright( 'Uncaught error in %s:\n\t%s' ), chalk.hex( '#FFA500' ).bold( buildPath( modData ).path ), errObject.stack );
    }
    throw new Err( 'Unable to initialize bot database.', errObject );
  }
};