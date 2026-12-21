const path = require( 'path' );
const root = process.cwd();
const modData = { ext: 'js', file: 'buildPath.js', group: 'Utilities', name: 'buildPath', path: path.resolve( root, 'functions/Utilities/buildPath.js' ), type: 'functions' };
const ansi = require( '../ansi.js' );

/** Resolves a structured path configuration into an absolute filesystem path relative to the ShoeBot project root.
 * Loaded into bot.buildPath in index.js.
 *
 * @param { Object | string } objPath - The path configuration object or a raw path string.
 *   If a raw string is supplied, it will be broken into an object for processing.
 * @param { string } [ objPath.ext ] - Optional file extension, without the leading dot. An empty string is permitted.
 * @param { string } [ objPath.file ] - Optional filename override.
 *   If supplied and different from the calculated filename, the calculated filename is retained as bFile.
 * @param { string | Array< string | number | Date > } [ objPath.group ] - Optional subdirectory or array of nested subdirectories.
 * @param { Array< string | number | Date > } [ objPath.groups ] - Optional array of nested subdirectories.
 *   If both group and groups are supplied, they are processed and added to the full path in that order.
 * @param { boolean } [ objPath.isNamelessExtHiddenFilename ] - Optional toggle to suppress warning for ext without name creating a pseudo hidden filename.
 * @param { string } [ objPath.name ] - Optional base filename.
 * @param { string } [ objPath.path ] - Optional path override.
 *   If supplied and different from the validated calculated path, the validated calculated path is retained as bPath.
 * @param { string } [ objPath.platform ] - Optional platform directory.
 * @param { string } [ objPath.type ] - Optional directory category.
 *
 * @returns { Object } An object containing the original configuration properties and the calculated or overridden values:
 *   - file: The calculated filename, unless overridden by objPath.file.
 *     - bFile: The calculated filename when file is overridden.
 *   - path: The calculated absolute path, unless overridden by objPath.path when objPath.file already exists.
 *     - bPath: The validated calculated absolute path when path is overridden.
 *
 * @description
 * Array elements are normalized before being added to the path:
 *   - Strings are retained.
 *   - Finite numbers are converted to strings.
 *   - Valid Date objects are converted to UTC timestamps in YYYY-MM-DDT########Z format,
 *     where ######## is an eight-digit zero-padded number of milliseconds since midnight UTC.
 *   - Unsupported elements are ignored.
 *
 * Empty array elements are removed before path resolution.
 * Empty arrays and single-element arrays generate console warnings or informational messages, respectively.
 *
 * The calculated absolute path is validated to ensure it remains within the ShoeBot project root.
 * If validation fails, a warning is logged and the calculated path falls back to the project root.
 *
 * Path validation checks the resolved path, not whether the resulting file or directory exists.
 * It does not perform filesystem existence checks.
 *
 * Caller-supplied file and path overrides take precedence over the calculated values.
 * The bFile and bPath properties preserve the corresponding calculated values when overrides are supplied.
 */
module.exports = ( objPath = {} ) => {
  if ( typeof objPath === 'string' ) {
    const knownPathPrefixes = {
      'functions/i18n/': { groups: [ 'i18n' ], type: 'functions' },
      'functions/loggers/': { groups: [ 'loggers' ], type: 'functions' },
      'functions/Utilities/': { groups: [ 'Utilities' ], type: 'functions' },
      'functions/': { type: 'functions' },
      'i18n/': { type: 'i18n' },
      'jsonObjects/': { type: 'jsonObjects' },
      'mongodb/methods/platforms/': { groups: [ 'platforms' ], platform: 'methods', type: 'mongodb' },
      'mongodb/methods/': { platform: 'methods', type: 'mongodb' },
      'mongodb/models/Bot/Platforms/': { groups: [ 'Bot', 'Platforms' ], platform: 'models', type: 'mongodb' },
      'mongodb/models/Bot/': { groups: [ 'Bot' ], platform: 'models', type: 'mongodb' },
      'mongodb/models/': { platform: 'models', type: 'mongodb' },
      'mongodb/types/': { platform: 'types', type: 'mongodb' },
      'mongodb/': { type: 'mongodb' },
      'platforms/': { type: 'platforms' },
      'webDashboard/': { type: 'webDashboard' }
    };
    let processPath = objPath.replace( /\\/g, '/' );
    if ( processPath.startsWith( '$/' ) ) { processPath = processPath.slice( 2 ); }
    if ( processPath.startsWith( '/' ) ) { processPath = processPath.slice( 1 ); }
    let probablePath = {};
    const dissectString = ( strVal ) => {
      const strGroups = strVal.split( '/' );
      const strFile = strGroups.pop();
      const boolNEHF = Number( strFile && strFile !== '.' && strFile !== '..' ? strFile.startsWith( '.' ) : false );
      const arrFile = strFile.split( '.' );
      const strExt = arrFile.length + boolNEHF >= 2 ? arrFile.pop() : null;
      const strName = arrFile.length + boolNEHF === 1 ? null : ( boolNEHF ? '.' : '' ) + arrFile.join( '.' );
      return { strExt, strGroups, strName };
    };
    Object.keys( knownPathPrefixes ).some( prefix => {
      if ( processPath.startsWith( prefix ) ) {
        const baseObj = knownPathPrefixes[ prefix ];
        if ( !baseObj.groups ) { baseObj.groups = []; }
        const regexReplace = new RegExp( '^' + prefix );
        processPath = processPath.replace( regexReplace, '' );
        const { strExt, strGroups, strName } = dissectString( processPath );
        probablePath = { ...baseObj, ext: strExt, group: [ ...baseObj.groups, ...strGroups ], name: strName, path: processPath };
        return true;
      }
      if ( !probablePath.calculated ) {
        const { strExt, strGroups, strName } = dissectString( processPath );
        probablePath = { calculated: true, ext: strExt, group: strGroups, name: strName, path: processPath };
      }
      return false;
    } );
    if ( probablePath.calculated ) {
      console.log( ansi.caution( 'Unable to match known path prefix in %s from %s.  Returning logical guess: %o' ), modData.path, objPath, probablePath );
      delete probablePath.calculated;
    }
    objPath = probablePath;
  }
  const { ext, group, groups, isNamelessExtHiddenFilename, name, platform, type } = objPath;
  const pathBuilder = [];
  if ( typeof type === 'string' ) { pathBuilder.push( type ); }
  if ( typeof platform === 'string' ) { pathBuilder.push( platform ); }
  if ( typeof group === 'string' ) { pathBuilder.push( group ); }
  if ( Array.isArray( group ) || Array.isArray( groups ) ) {
    const groupW = [ ...( Array.isArray( group ) ? group : [] ), ...( Array.isArray( groups ) ? groups : [] ) ];
    if ( groupW.length === 0 ) { console.log( ansi.warn( 'Empty array received in %o:\n%o' ), modData, objPath ); }
    else {
      if ( groupW.length === 1 ) { console.info( 'Single item array received in %o:\n%o', modData, objPath ); }
      groupW.forEach( ( g, i ) => {
        if ( typeof g === 'string' ) { groupW[ i ] = g; }
        else if ( Number.isFinite( g ) ) { groupW[ i ] = String( g ); }
        else if ( Object.prototype.toString.call( g ) === '[object Date]' && !Number.isNaN( g.getTime() ) ) {
          const date = g.getUTCFullYear() + '-' + String( g.getUTCMonth() + 1 ).padStart( 2, '0' ) + '-' + String( g.getUTCDate() ).padStart( 2, '0' );
          const time = String( ( ( ( ( g.getUTCHours() * 60 ) + g.getUTCMinutes() ) * 60 + g.getUTCSeconds() ) * 1000 ) + g.getUTCMilliseconds() ).padStart( 8, '0' );
          groupW[ i ] = date + 'T' + time + 'Z';
        }
        else { groupW[ i ] = null; }
      } );
      pathBuilder.push( ...groupW );
    }
  }
  const dateiname = typeof name === 'string' ? name : '';
  const dateiendung = typeof ext === 'string' ? '.' + ext : '';
  if ( !isNamelessExtHiddenFilename && !dateiname && dateiendung ) {
    console.log(
      ansi.warn( '%sension provided without file%s creating a pseudo hidden filename of "%s" - please check your code.' ),
      ansi.bold( 'ext' ), ansi.bold( 'name' ), dateiendung
    );
  }
  const file = dateiname + dateiendung || null;
  pathBuilder.push( file );
  let res = path.resolve( root, pathBuilder.filter( e => !!e ).join( '/' ) );
  const relative = path.relative( root, res );
  if ( relative === '..' || relative.startsWith( '..' + path.sep ) || path.isAbsolute( relative ) ) {
    console.log(
      ansi.warn( '%s is returning the root path because parameters resulted in an invalid path:\n%o' ),
      modData.path, { bFile: file, bPath: res, ...objPath }
    );
    res = root;
  }
  if ( objPath.file && objPath.file !== file ) { objPath.bFile = file; }
  if ( objPath.bFile && objPath.path && objPath.path !== res ) { objPath.bPath = res; }
  else if ( objPath.path && objPath.path !== res ) { objPath.path = res; }
  return { file: file, path: res, ...objPath, isBuildPath: true };
};
