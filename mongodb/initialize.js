const modData = { ext: 'js', name: 'initialize', type: 'mongodb' };
const bot = require( process.cwd() );
const { ansi, buildPath, env, Err, secrets } = bot;
const { isMongoDoc, isMongoObjectId, isMongoSubDoc } = require( buildPath( { ext: 'js', name: 'dataStructures', type: 'functions' } ).path );
const mongoose = require( 'mongoose' );
mongoose.set( 'strictQuery', false );
const mongo = { isDoc: isMongoDoc, isObjectId: isMongoObjectId, isSubDoc: isMongoSubDoc, mongoose: mongoose };
const { Core } = secrets;
const z = {
  methods: {
    getBotConfig: buildPath( { ...modData, name: 'getBotDB', platform: 'methods' } )
  },
  models: {
    BotConfig: buildPath( { ...modData, group: 'Bot', name: 'BotConfig', platform: 'models' } )
  },
  types: {
    Snowflake: buildPath( { ...modData, name: 'Snowflake', platform: 'types' } )
  }
};
require( z.types.Snowflake.path );
mongo.types; mongoose.Types;
require( z.models.BotConfig.path );
bot.mongo = mongo;
const getBotConfig = require( z.methods.getBotConfig.path );

/** Initializes the MongoDB connection and bot database configuration.
 *
 * Establishes the database connection, loads the bot configuration,
 * and assigns the resulting connection and configuration to bot.db.
 *
 * @returns { Promise< void > } A Promise that resolves when initialization completes.
 * @throws { Err } If database initialization fails.
 */
const initialize = async () => {
  try {
    if ( !Core.DB.credentials ) {// log error to console then throw new Err() }
      console.log( '%s Please add it and try again.', ansi.error( 'mongodb authentication credential string missing from .env file.' ) );
      throw new Err( 'MongoDB authentication credentials missing.', { wasCaught: true } );
    }
    else {// log success to console and also send it to stderr for future logging. }
      console.log( ansi.success( 'MongoDB authentication credentials found!' ) );
      console.warn( ansi.success( 'MongoDB authentication credentials found!' ) );
    }
    bot.db = { config: {}, connection: {} };
    await mongoose.connect( Core.DB.credentials, { dbName: 'ALPHA-EoD' } ).then( async () => {// log success to console and also send it to stderr for future logging. } )
      console.log( ansi.success( 'Connected bot to MongoDB.' ) );
      console.warn( ansi.success( 'Connected bot to MongoDB.' ) );
      bot.db.config = await getBotConfig();
    } )
    .catch( errConnect => { throw new Err( 'Failed to connect bot to MongoDB.', { caughtErr: errConnect, errBot: { wasCaught: true } } ); } );
    bot.db.connection = mongoose.connection;
  }
  catch ( errObject ) {
    if ( !errObject.errBot?.wasCaught ) {
      console.log( ansi.warn( 'Uncaught error in %s:\n\t%s' ), ansi.path( buildPath( modData ).path ), errObject.stack );
    }
    throw new Err( 'Failed to initialize database.', errObject );
  }
};

module.exports = initialize();
