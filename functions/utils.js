const modData = { ext: 'js', name: 'utils', type: 'functions' };

/** Loads and exposes ShoeBot's shared utility modules.
 *
 * @module utils
 *
 * @description
 *   Provides common data structure helpers, path resolution, duration formatting, secret management, internationalization, and parsing utilities.
 *
 * @property { Function } count - Counts the number of patterns in a string.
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
const count = ( str, pattern ) => {
  if ( typeof str !== 'string' ) { return 0; }
  if ( typeof pattern !== 'string' && !( pattern instanceof RegExp ) ) { return 0; }
  if ( typeof pattern === 'string' ) {
    if ( pattern === '' ) { return 0; }
    const match = pattern.match( /^\/(.+)\/([dgimsuvy]*)$/ );
    if ( match ) {
      const flags = match[ 2 ] ? Array.from( new Set( [ ...match[ 2 ].split( '' ), 'g' ] ) ) : [ 'g' ];
      try { pattern = new RegExp( match[ 1 ], flags.join( '' ) ); }
      catch ( err ) {
        if ( err instanceof SyntaxError ) { return str.split( pattern ).length - 1; }
        const warningMsg = '%s:count() returning `0` after encountering a %s attempting to process `%s` string `pattern` as a RegExp.';
        console.warn( warningMsg, ansi.path( modPaths.utils ), ansi.bold( typeof err ), pattern );//Should use logger later
        return 0;
      }
    }
    else { return str.split( pattern ).length - 1; }
  }
  if ( !pattern.global ) { pattern = new RegExp( pattern.source, pattern.flags + 'g' ); }
  return ( str.match( pattern ) || [] ).length;
};
const { isNativeJS, isNodeJS, isPlainObject, isFSOptions, asBoolean, getType } = require( modPaths.dS );
const dS = { isNativeJS, isNodeJS, isPlainObject, isFSOptions, asBoolean, getType };
const duration = require( modPaths.duration );
const fm = require( modPaths.fileManager );
const getSecrets = require( modPaths.getSecrets );
const i18n = require( modPaths.i18n );
const parser = require( modPaths.parser );

module.exports = { count, dS, buildPath, duration, fm, getSecrets, i18n, parser };
