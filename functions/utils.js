const modData = { ext: 'js', name: 'utils', type: 'functions' };
const ansi = require( './ansi.js' );
const buildPath = require( './Utilities/buildPath.js' );

/** Loads ShoeBot's shared utility modules and return as collection in a single object.
 *
 * The internationalization and parser modules are themselves loaders, allowing their platform-specific utilities to be grouped together.
 *
 * @returns { {
 *   asBoolean: Function,
 *   buildPath: Function,
 *   duration: Function,
 *   getJSON: Function,
 *   i18n: Object< Function >,
 *   isPlainObject: Function,
 *   parser: Function
 * } } An object containing the loaded utility modules.
 */
module.exports = () => {
  const basePath = { ...modData, group: 'Utilities' };
  const modPaths = {
    buildPath: buildPath( { ...basePath, name: 'buildPath' } ).path,
    dataStructures: buildPath( { ...modData, name: 'dataStructures' } ).path,
    duration: buildPath( { ...basePath, name: 'duration' } ).path,
    getSecrets: buildPath( { ...basePath, name: 'getSecrets' } ).path,
    i18n: buildPath( { ...basePath, name: 'getInternationalizations' } ).path,
    parser: buildPath( { ...basePath, name: 'parser' } ).path,
    utils: buildPath( modData ).path
  };
  const { asBoolean, isPlainObject } = require( modPaths.dataStructures );
  return {
    asBoolean: asBoolean,
    buildPath: buildPath,
    duration: require( modPaths.duration ),
    getJSON: value => {
      try { return require( value ); }
      catch ( fileError ) {
        const errMsg = modPaths.utils + ':getJSON() failed to get a valid ' + value + ' file';
        console.log( ansi.error( errMsg + '.' ) );
        console.error( ansi.error( errMsg + ':\n\t%o' ), fileError );
        return {};
      }
    },
    getSecrets: require( modPaths.getSecrets ),
    i18n: require( modPaths.i18n )(),
    isPlainObject: isPlainObject,
    parser: require( modPaths.parser ),
  };
}
