const modData = { ext: 'js', name: 'utils', type: 'functions' };

/** @module utils - Loads and exposes ShoeBot's shared utility modules.
 *
 * @description Provides common data structure helpers, path resolution, duration formatting, secret management, internationalization, and parsing utilities.
 *
 * @property { Object< Function > } dS - Following collection of data structure checks and identifiers.
 *   @property { Function } isNativeJS - Checks whether a value is a native JavaScript structure.
 *   @property { Function } isNodeEnv - Checks whether a value is a Node.js process.env object.
 *   @property { Function } isNodeJS - Checks whether a value is a Node.js structure.
 *   @property { Function } isPlainObject - Checks whether a value is a plain object.
 *   @property { Function } isFSOptions - Checks whether a value is a valid fs option object/string.
 *   @property { Function } asBoolean - Converts a supported boolean-like value to a boolean.
 *   @property { Function } getType - Gets the type name of a passed in structure.
 * @property { Function } buildPath - Resolves a structured path configuration into an absolute filesystem path.
 * @property { Function } duration - Formats a duration in milliseconds into a human-readable string.
 * @property { Object< Function > } fm - Collection of file system management utilities.
 *   @property { Function } appendFile - Appends data to a file.
 *   @property { Function } chmod - Changes filesystem permissions.
 *   @property { Function } createDirectory - Creates a directory.
 *   @property { Function } doesDirectoryExist - Checks whether a directory exists.
 *   @property { Function } doesFileExist - Checks whether a file exists.
 *   @property { Function } getInfo - Gets filesystem information about a path.
 *   @property { Function } getJSON - Reads and parses a JSON file.
 *   @property { Function } isDirectoryEmpty - Checks whether a directory is empty.
 *   @property { Function } isFileEmpty - Checks whether a file is empty.
 *   @property { Function } readFile - Reads a file.
 *   @property { Function } removeDirectory - Removes a directory.
 *   @property { Function } removeFile - Removes a file.
 *   @property { Function } writeFile - Writes data to a file.
 * @property { Function } getSecrets - Loads and updates environment secrets for a specific persona.
 * @property { Object< Function > } i18n - Collection of internationalization utilities.
 *   @property { Function } validateLangCode - Validates an IANA language tag and retrieves its display name.
 * @property { Function } isPlainObject - Checks whether a value is a plain object.
 * @property { Function } parser - Platform-specific parser utility loader.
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
