const modData = { ext: 'js', name: 'utils', type: 'functions' };

/** Loads and exposes ShoeBot's shared utility modules.
 *
 * @module utils
 *
 * @description
 *   Provides common data structure helpers, path resolution, duration formatting, secret management, internationalization, and parsing utilities.
 *
 * @property { Object< Function > } dS - Following collection of data structure checks and identifiers.
 *  - { Function } isNativeJS - Checks whether a value is a native JavaScript structure.
 *  - { Function } isNodeEnv - Checks whether a value is a Node.js process.env object.
 *  - { Function } isNodeJS - Checks whether a value is a Node.js structure.
 *  - { Function } isPlainObject - Checks whether a value is a plain object.
 *  - { Function } isFSOptions - Checks whether a value is a valid fs option object/string.
 *  - { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 *  - { Function } getType - Gets the type name of a passed in structure.
 * @property { Function } buildPath - Resolves a structured path configuration into an absolute filesystem path.
 * @property { Function } duration - Formats a duration in milliseconds into a human-readable string.
 * @property { Object< Function > } fm - Collection of file system management utilities.
 *  - { Function } appendFile - Appends data to a file.
 *  - { Function } chmod - Changes filesystem permissions.
 *  - { Function } createDirectory - Creates a directory.
 *  - { Function } doesDirectoryExist - Checks whether a directory exists.
 *  - { Function } doesFileExist - Checks whether a file exists.
 *  - { Function } getInfo - Gets filesystem information about a path.
 *  - { Function } getJSON - Reads and parses a JSON file.
 *  - { Function } isDirectoryEmpty - Checks whether a directory is empty.
 *  - { Function } isFileEmpty - Checks whether a file is empty.
 *  - { Function } readFile - Reads a file.
 *  - { Function } removeDirectory - Removes a directory.
 *  - { Function } removeFile - Removes a file.
 *  - { Function } writeFile - Writes data to a file.
 * @property { Function } getSecrets - Loads and updates environment secrets for a specific persona.
 * @property { Object< Function > } i18n - Collection of internationalization utilities.
 *  - { Function } validateLangCode - Validates an IANA language tag and retrieves its display name.
 * @property { Function } isPlainObject - Checks whether a value is a plain object.
 * @property { Function } parser - Platform-specific parser utility loader.
 *
 */
const ansi = require( './ansi.js' );//replace with logger later
const buildPath = require( './Utilities/buildPath.js' );

const basePath = { ...modData, group: 'Utilities' };
const modPaths = {
  dS: buildPath( { ...modData, name: 'dataStructures' } ).path,
  duration: buildPath( { ...basePath, name: 'duration' } ).path,
  fileManager: buildPath( { ...basePath, name: 'fileManager' } ).path,
  getSecrets: buildPath( { ...basePath, name: 'getSecrets' } ).path,
  i18n: buildPath( { ...basePath, name: 'getInternationalizations' } ).path,
  parser: buildPath( { ...basePath, name: 'parser' } ).path,
  utils: buildPath( modData ).path
};
const { isNativeJS, isNodeJS, isPlainObject, isFSOptions, asBoolean, getType } = require( modPaths.dS );
const dS = { isNativeJS, isNodeJS, isPlainObject, isFSOptions, asBoolean, getType };
const duration = require( modPaths.duration );
const fm = require( modPaths.fileManager );
const getSecrets = require( modPaths.getSecrets );
const i18n = require( modPaths.i18n );
const parser = require( modPaths.parser );

module.exports = { dS, buildPath, duration, fm, getSecrets, i18n, parser };
