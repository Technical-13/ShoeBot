const buildPath = require( './Utilities/buildPath.js' );
const modData = buildPath( { ext: 'js', group: 'Utilities', name: 'parser', type: 'functions' } );

module.exports = () => {
  const modPaths = {
//    discord: buildPath( { name: 'parser', platform: 'discord', type: 'functions' } ).path
  };
  return {
//    discord: require( modPaths.discord )
  };
}