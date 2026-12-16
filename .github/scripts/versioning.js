'use strict';

const fs = require( 'node:fs' );
const { execFileSync } = require( 'node:child_process' );

const githubUtils = require( './githubUtils' );
const VERSIONING_DEFINITIONS = [
  { name: 'actions', color: '0366d6', description: 'GitHub Actions tracking' },
  { name: 'versioning', color: '1d76db', description: 'Package version metadata tracking' }
];

const MARKER = '[versioning-metadata]';
const PACKAGE_PATH = 'package.json';

/** Executes a command and returns its trimmed output.
 *
 * @param { string } command
 * @param { Array } args
 * @param { Object } options
 * @returns { string }
 */
function runCommand( command, args, options = {} ) {
  return execFileSync( command, args, { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'inherit' ], ...options } ).trim();
}

/** Throws an error with the supplied message.
 *
 * @param { string } message
 */
function fail( message ) { throw new Error( message ); }

/** Reads and validates package version metadata.
 *
 * @returns { Object }
 */
function getPackageData() {
  const packageData = JSON.parse( fs.readFileSync( PACKAGE_PATH, 'utf8' ) );
  if ( !Array.isArray( packageData.versionData ) || !packageData.versionData.length ) { fail( 'package.json must contain a non-empty versionData array.' ); }
  if ( !Array.isArray( packageData.noVersionBranches ) ) { fail( 'package.json must contain a noVersionBranches array.' ); }
  return packageData;
}

/** Retrieves and parses the branch commit history.
 *
 * @returns { Array }
 */
function getCommits() {
  return runCommand( 'git', [ 'log', '--format=%H%x09%ct%x09%cI%x09%s', 'HEAD' ] )
    .split( '\n' )
    .filter( Boolean )
    .map( line => {
      const [ sha, timestamp, isoTimestamp, ...subjectParts ] = line.split( '\t' );
      return { sha, timestamp: Number( timestamp ), isoTimestamp, subject: subjectParts.join( '\t' ) };
    } );
}

/** Excludes workflow-generated metadata commits.
 *
 * @param { Array } commits
 * @returns { Array }
 */
function getSourceCommits( commits ) {  return commits.filter( commit => !commit.subject.startsWith( MARKER ) ); }

/** Finds the current branch's version metadata.
 *
 * @param { Object } packageData
 * @param { string } branch
 * @returns { Object }
 */
function getBranchEntry( packageData, branch ) {
  const entryIndex = packageData.versionData.findIndex( entry => entry.branch === branch );
  return { entry: entryIndex === -1 ? null : packageData.versionData[ entryIndex ], entryIndex, isIgnored: packageData.noVersionBranches.includes( branch ) };
}

/** Recalculates the package version from shared metadata.
 *
 * @param { Object } packageData
 */
function updateVersion( packageData ) {
  const { versionData } = packageData;
  packageData.version = [ versionData.length, versionData[ 0 ].releases.length - 1, versionData[ 0 ].patches ].join( '.' );
}

/** Writes package metadata to disk.
 *
 * @param { Object } packageData
 */
function savePackageData( packageData ) { fs.writeFileSync( PACKAGE_PATH, JSON.stringify( packageData, null, 2 ) + '\n' ); }

/** Runs the version metadata workflow.
 *
 * @param { Object } options
 * @param { Object } options.github
 * @param { Object } options.context
 * @param { Object } options.core
 */
async function run( { github, context, core } ) {
  const packageData = getPackageData();
  const branch = context.ref.replace( 'refs/heads/', '' );
  const { entry, entryIndex, isIgnored } = getBranchEntry( packageData, branch );
  const markAsRelease = context.payload.inputs?.mark_as_release === true;
  const resolveBranches = context.payload.inputs?.resolve_branches === true;
  const resolution = context.payload.inputs?.branch_resolution;
  if ( markAsRelease && resolveBranches ) { fail( 'A release and branch resolution cannot be performed in the same run.' ); }

  // Remaining workflow operations will be added here.
  core.info( `Processing version metadata for '${ branch }'.` );
}

module.exports = { run };
