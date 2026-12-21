const modData = { ext: 'js', group: 'Utilities', name: 'fileManager', type: 'functions' };

/** Manages filesystem inspection, reading, and writing operations.
 *
 * @module fileManager
 *
 * @property { Function } appendFile - Appends data to a file.
 * @property { Function } chmod - Changes filesystem permissions.
 * @property { Function } createDirectory - Creates a directory.
 * @property { Function } doesDirectoryExist - Checks whether a directory exists.
 * @property { Function } doesFileExist - Checks whether a file exists.
 * @property { Function } getInfo - Gets filesystem information about a path.
 * @property { Function } getJSON - Reads and parses a JSON file.
 * @property { Function } isDirectoryEmpty - Checks whether a directory is empty.
 * @property { Function } isFileEmpty - Checks whether a file is empty.
 * @property { Function } readFile - Reads a file.
 * @property { Function } removeDirectory - Removes a directory.
 * @property { Function } removeFile - Removes a file.
 * // Implementation currently deferred // @property { Function } watch - Adds a listener to watch a file for changes.
 * @property { Function } writeFile - Writes data to a file.
 */
const fs = require( 'node:fs' );
const buildPath = require( './buildPath.js' );
const Err = require( buildPath( { ext: 'js', name: 'Err', type: 'functions' } ).path );
const modPath = buildPath( modData );
const { isFSOptions, isPlainObject } = require( buildPath( { ext: 'js', name: 'dataStructures', type: 'functions' } ).path );

/** Standardizes a targetPath string into a buildPath object for improved processing.
 *
 * @param { Object | string } targetPath - the path to standardize into an object
 * @returns { Object } - the buildPath object
 * @throws { TypeError } - when targetPath isn't an accepted data type.
 */
const standardizePath = targetPath => {
  if ( isPlainObject( targetPath ) && targetPath.isBuildPath ) { return targetPath; }
  if ( typeof targetPath === 'string' ) { return buildPath( targetPath ); }
  throw new TypeError( '`' + typeof targetPath + '` is not a valid `targetPath` input type for `' + modPath.path + ':standardizePath()`' );
};

/** Appends data to a file.
 *
 * Creates the file if it doesn't exist, provided its parent directory exists.
 *
 * @param { Object | string } targetPath - The file path to append to.
 * @param { string | Buffer | TypedArray | DataView } data - The data to append.
 * @param { Object | string } [ options ] - The append options or encoding.
 * @returns { void }
 */
const appendFile = ( targetPath, data, options ) => fs.appendFileSync( standardizePath( targetPath ).path, data, options );

/** Changes filesystem permissions for a file or directory.
 *
 * @param { Object | string } targetPath - The path whose permissions to change.
 * @param { number | string } mode - The new filesystem permission mode.
 * @returns { void }
 */
const chmod = ( targetPath, mode ) => fs.chmodSync( standardizePath( targetPath ).path, mode );

/** Creates a directory.
 *
 * @param { Object | string } targetPath - The directory path to create.
 * @param { Object } [ options ] - Directory creation options.
 * @returns { string | undefined } The first directory created when recursive, otherwise undefined.
 */
const createDirectory = ( targetPath, options ) => fs.mkdirSync( standardizePath( targetPath ).path, options );

/** Checks whether the current process has the specified access to a path.
 *
 * @param { Object | string } targetPath - The absolute path to check.
 * @param { number } access - The requested filesystem access.
 * @returns { boolean } Whether the requested access is available.
 */
const hasAccess = ( targetPath, access ) => {
  targetPath = standardizePath( targetPath );
  try { fs.accessSync( targetPath.path, access ); return true; }
  catch { return false; }
};

/** Gets filesystem information about a file or directory.
 *
 * @param { Object | string } targetPath - The path to inspect.
 * @returns { {
 *   createdAt: Date | null,
 *   ext: string | null,
 *   filename: string | null,
 *   isDirectory: boolean,
 *   isEmpty: boolean | null,
 *   isFile: boolean,
 *   exists: boolean,
 *   lastModifiedAt: Date | null,
 *   lastTouchedAt: Date | null,
 *   path: string,
 *   permissions: { execute: boolean, read: boolean, write: boolean, ugo: string },
 *   size: number | null
 * } } Information about the requested path.
 */
const getInfo = targetPath => {
  targetPath = standardizePath( targetPath );
  const absolutePath = targetPath.path;
  const isFile = !!targetPath.file;
  const filename = isFile ? targetPath.name || '' : null;
  const ext = isFile ? targetPath.ext || '' : null;
  const permissions = { execute: false, read: false, write: false, ugo: '000' };
  const info = {
    createdAt: null,
    exists: false,
    ext: ext,
    filename: filename,
    isDirectory: false,
    isEmpty: null,
    isFile: false,
    lastModifiedAt: null,
    lastTouchedAt: null,
    path: absolutePath,
    permissions: permissions,
    size: null
  };
  let stats;
  try { stats = fs.statSync( absolutePath ); }
  catch ( err ) {
    if ( err.code === 'ENOENT' || err.code === 'ENOTDIR' ) { return info; }
    throw err;
  }
  info.createdAt = stats.birthtime;
  info.isDirectory = stats.isDirectory();
  info.isFile = stats.isFile();
  info.exists = true;
  info.lastModifiedAt = stats.mtime;
  info.lastTouchedAt = stats.atime;
  info.permissions = {
    execute: hasAccess( absolutePath, fs.constants.X_OK ),
    read: hasAccess( absolutePath, fs.constants.R_OK ),
    write: hasAccess( absolutePath, fs.constants.W_OK ),
    ugo: ( stats.mode & 0o777 ).toString( 8 ).padStart( 3, '0' )
  };
  info.size = stats.size;
  if ( info.isFile ) { info.isEmpty = stats.size === 0; }
  else if ( info.isDirectory ) {
    try { info.isEmpty = fs.readdirSync( absolutePath ).length === 0; }
    catch { info.isEmpty = null; }
  }
  return info;
};

/** Reads and parses a JSON file.
 *
 * @param { Object | string } targetPath - The JSON file path to read.
 * @param { * } [ fallback ] - The value to return if reading or parsing fails.
 * @param { Object | string } [ options ] - JSON read file options or encoding string.
 * @param { string } [ options.encoding = 'utf8' ] - Character encoding for reading the file.
 * @returns { * } The parsed JSON value or fallback value.
 */
const getJSON = ( targetPath, ...args ) => {
  targetPath = standardizePath( targetPath );
  let noErr = false, fallback, rawOptions;
  if ( args.length >= 2 ) { [ fallback, rawOptions ] = args; noErr = true; }
  else if ( args.length === 1 ) { if ( isFSOptions( args[ 0 ] ) ) { rawOptions = args[ 0 ]; } else { fallback = args[ 0 ]; noErr = true; } }
  if ( !isFSOptions( rawOptions ) ) {// Should use logger later.
    console.warn( '%s:getJSON() got invalid fs options value. Using default instead.\n\tReceived: %o\n\tEvaluated options: %o', modData, { targetPath, ...args }, rawOptions );
  }
  const options = isFSOptions( rawOptions ) ? ( typeof rawOptions === 'string' ? { encoding: rawOptions } : { encoding: 'utf8', ...rawOptions } ) : { encoding: 'utf8' };
  try { return JSON.parse( readFile( targetPath, options ) ); }
  catch ( err ) {
    if ( noErr ) { return fallback; }
    const errReadParse = err instanceof SyntaxError ? 'parse' : 'read';
    throw new Err( 'Failed to ' + errReadParse + ' JSON file.', { arguments: { targetPath, ...args }, botErr: err, inFunction: 'getJSON()', module: modData } );
  }
};

/** Checks whether a directory exists.
 *
 * @param { Object | string } targetPath - The directory path to check.
 * @returns { boolean } Whether the directory exists.
 */
const doesDirectoryExist = targetPath => getInfo( targetPath ).isDirectory;

/** Checks whether a file exists.
 *
 * @param { Object | string } targetPath - The file path to check.
 * @returns { boolean } Whether the file exists.
 */
const doesFileExist = targetPath => getInfo( targetPath ).isFile;

/** Checks whether a directory is empty.
 *
 * @param { Object | string } targetPath - The directory path to check.
 * @returns { boolean } Whether the directory is empty.
 */
const isDirectoryEmpty = targetPath => { const info = getInfo( targetPath ); return info.isDirectory && info.isEmpty === true; };

/** Checks whether a file is empty.
 *
 * @param { Object | string } targetPath - The file path to check.
 * @returns { boolean } Whether the file is empty.
 */
const isFileEmpty = targetPath => { const info = getInfo( targetPath ); return info.isFile && info.isEmpty === true; };

/** Reads a file.
 *
 * @param { Object | string } targetPath - The file path to read.
 * @param { Object | string } [ options ] - The read options or encoding.
 * @returns { Buffer | string } The file contents.
 */
const readFile = ( targetPath, options ) => fs.readFileSync( standardizePath( targetPath ).path, options );

/** Removes a directory and optionally its contents.
 *
 * @param { Object | string } targetPath - The directory path to remove.
 * @param { Object } [ options ] - Removal options.
 * @param { Object } [ options.recursive = false ] - Toggle to remove the directory and contents, if any exist.
 * @returns { void }
 */
const removeDirectory = ( targetPath, options = { recursive: false } ) => {
  const absolutePath = standardizePath( targetPath ).path;
  if ( options.recursive === true ) { return fs.rmSync( absolutePath, options ); }
  return fs.rmdirSync( absolutePath );
};

/** Removes a file.
 *
 * @param { Object | string } targetPath - The file path to remove.
 * @param { Object } [ options ] - Removal options.
 * @returns { void }
 */
const removeFile = ( targetPath, options ) => fs.rmSync( standardizePath( targetPath ).path, options );

/** Watches a file or directory for filesystem changes.
 *
 * Potential future uses include detecting unexpected modifications to protected configuration files,
 * monitoring externally changed files, and notifying bot listeners when watched paths are created, changed, or deleted.
 *
 * @param { Object | string } targetPath - The file or directory path to watch.
 * @param { Object } [ options ] - Watch options.
 * @param { Function } listener - Callback invoked when a filesystem change is detected.
 * @returns { fs.FSWatcher } The filesystem watcher.
 */
// const watch = ( targetPath, options, listener ) => fs.watch( standardizePath( targetPath ).path, options, listener );

/** Writes data to a file.
 *
 * @param { Object | string } targetPath - The file path to write.
 * @param { string | Buffer | TypedArray | DataView } data - The data to write.
 * @param { Object | string } [ options ] - The write options or encoding.
 * @returns { void }
 */
const writeFile = ( targetPath, data, options ) => fs.writeFileSync( standardizePath( targetPath ).path, data, options );

const getStats = { getInfo, doesDirectoryExist, doesFileExist, isDirectoryEmpty, isFileEmpty };
const modifyFileSystem = { appendFile, chmod, createDirectory, readFile, removeDirectory, removeFile, writeFile };
module.exports = { getJSON, ...getStats, ...modifyFileSystem };
