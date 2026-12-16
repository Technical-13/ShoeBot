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
  if ( !packageData.versionData ) { packageData.versionData = []; }
  if ( !packageData.noVersionBranches ) { packageData.noVersionBranches = []; }
  if ( !Array.isArray( packageData.versionData ) ) { fail( '"versionData" in "' + PACKAGE_PATH + '" must be an array.' ); }
  if ( !Array.isArray( packageData.noVersionBranches ) ) { fail( '"noVersionBranches" in "' + PACKAGE_PATH + '" must be an array.' ); }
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
function getSourceCommits( commits ) { return commits.filter( commit => !commit.subject.startsWith( MARKER ) ); }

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
 * @returns { Object }
 */
async function run( { github, context, core } ) {
  const packageData = getPackageData();
  const branch = context.ref.replace( 'refs/heads/', '' );
  const { entry, isIgnored } = getBranchEntry( packageData, branch );
  const operation = context.payload.inputs?.operation || 'automatic';
  const isTracked = Boolean( entry );
  if ( isTracked && isIgnored ) { fail( 'Branch "' + branch + '" cannot be both tracked and ignored.' ); }
  let result = { branch, operation, status: 'ready' };
  const res = {
    createMinor: ' it before creating a minor release.',
    ignored: 'Branch "' + branch + '" is' + ( isIgnored ? ' already ' : ' ' ) + 'ignored.',
    MoI: ' "major" or "ignore" ',
    tracked: 'Branch "' + branch + '" is already tracked.',
    untracked: 'Branch "' + branch + '" is untracked.',
  };
  switch ( operation ) {
    case 'automatic': case 'manual':
      if ( !isTracked && !isIgnored ) { fail( res.untracked + ' Run the workflow manually and select' + res.MoI + 'to resolve it.' ); }
      if ( isIgnored ) { result.status = 'skipped'; result.message = res.ignored + ' No version metadata changes are needed.'; }
      else { result.action = 'recalculate'; result.message = 'Recalculating version metadata for "' + branch + '".'; }
      break;
    case 'minor':
      if ( !isTracked ) {
        fail( isIgnored ? res.ignored + ' Select "major" to promote' + res.createMinor : res.untracked + ' Select' + res.MoI + 'to resolve' + res.createMinor );
      }
      result.action = 'release';
      result.message = 'Creating a new minor release for "' + branch + '".';
      break;
    case 'major':
      if ( isTracked ) { fail( res.tracked + ' It cannot be promoted to another major version.' ); }
      result.action = 'promote';
      result.removeIgnored = isIgnored;
      result.message = 'Promoting "' + branch + '" to a new major version.';
      break;
    case 'ignore':
      if ( isTracked ) { fail( res.tracked + ' Remove it from "versionData" manually before ignoring it.' ); }
      if ( isIgnored ) { result.status = 'skipped'; result.message = res.ignored; }
      else { result.action = 'ignore';  result.message = 'Adding "' + branch + '" to "noVersionBranches".'; }
      break;
    default: fail( 'Unknown versioning operation "' + operation + '".' );
  }

  core.info( result.message );
  return result;
}

module.exports = { run };
