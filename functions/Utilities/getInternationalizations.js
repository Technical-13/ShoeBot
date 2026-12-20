const modData = { ext: 'js', group: 'Utilities', name: 'getInternationalizations', type: 'functions' };
const buildPath = require( './buildPath.js' );

const basePath = { ext: 'js', group: 'i18n', type: 'functions' };
// const platBasePath = { group: 'functions', type: 'platforms' };
// const platformPaths = {
  // discord: { ...platBasePath, platform: 'discord' }
// };
const modPaths = {
  // discordSlasher: buildPath( { ...platformPaths.discord, ext: 'js', name: 'i18nSlasher' } ).path,
  // getOptions: buildPath( { ...basePath, name: 'getOptions' } ).path,
  // getResponses: buildPath( { ...basePath, name: 'getResponses' } ).path,
  validateLangCode: buildPath( { ...basePath, name: 'validateLangCode' } ).path,
};

// const discordSlasher = require( modPaths.discordSlasher );
// const getOptions = require( modPaths.getOptions );
// const getResponses = require( modPaths.getResponses );
const validateLangCode = require( modPaths.validateLangCode );
    
module.exports = { validateLangCode };
