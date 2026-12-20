const modData = { ext: 'js', name: 'utils', type: 'functions' };

/** Loads and exposes ShoeBot's shared utility modules.
 *
 * Provides common data structure helpers, path resolution, duration formatting, secret management, internationalization, and parsing utilities.
 *
 * @module utils
 *
 * @property { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 * @property { Function } buildPath - Resolves a structured path configuration into an absolute filesystem path.
 * @property { Function } duration - Formats a duration in milliseconds into a human-readable string.
 * @property { Object< Function > } fm - Collection of file system management utilities.
 * @property { Function } getSecrets - Loads and updates environment secrets for a specific persona.
 * @property { Object< Function > } i18n - Collection of internationalization utilities.
 * @property { Function } isPlainObject - Checks whether a value is a plain object.
 * @property { Function } parser - Platform-specific parser utility loader.
 */
const ansi = require( './ansi.js' );//replace with logger later
const buildPath = require( './Utilities/buildPath.js' );

const basePath = { ...modData, group: 'Utilities' };
const modPaths = {
  dataStructures: buildPath( { ...modData, name: 'dataStructures' } ).path,
  duration: buildPath( { ...basePath, name: 'duration' } ).path,
  fileManager: buildPath( { ...basePath, name: 'fileManager' } ).path,
  getSecrets: buildPath( { ...basePath, name: 'getSecrets' } ).path,
  i18n: buildPath( { ...basePath, name: 'getInternationalizations' } ).path,
  parser: buildPath( { ...basePath, name: 'parser' } ).path,
  utils: buildPath( modData ).path
};
const { asBoolean, isPlainObject } = require( modPaths.dataStructures );
const duration = require( modPaths.duration );
const fm = require( modPaths.fileManager );
const getSecrets = require( modPaths.getSecrets );
const i18n = require( modPaths.i18n );
const parser = require( modPaths.parser );

module.exports = { asBoolean, buildPath, duration, fm, getSecrets, i18n, isPlainObject, parser };
