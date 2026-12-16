'use strict';

const fs = require( 'node:fs' );
const { execFileSync } = require( 'node:child_process' );

const githubUtils = require( './githubUtils' );
const VERSIONING_DEFINITIONS = [
  { name: 'actions', color: '0366d6', description: 'GitHub Actions tracking' },
  { name: 'versioning', color: '1d76db', description: 'Package version metadata tracking' }
];

const MARKER = '[versioning-metadata]';
const ISSUE_MARKER = '<!-- versioning-branch:';
const PACKAGE_PATH = 'package.json';

/** Executes a command and returns its trimmed output.
 *
 * @param { string } command
 * @param { Array } args
 * @param { Object } options
 * @returns { string }
 */
function runCommand( command, args, options = {} ) { return execFileSync( command, args, { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'inherit' ], ...options } ).trim(); }

/** Reads and validates package version metadata.
 *
 * @returns { Object }
 */
function getPackageData() {
  const packageData = JSON.parse( fs.readFileSync( PACKAGE_PATH, 'utf8' ) );
  if ( !packageData.versionData ) { packageData.versionData = []; }
  if ( !packageData.noVersionBranches ) { packageData.noVersionBranches = []; }
  if ( !Array.isArray( packageData.versionData ) ) { throw new Error( '"versionData" in "' + PACKAGE_PATH + '" must be an array.' ); }
  if ( !Array.isArray( packageData.noVersionBranches ) ) { throw new Error( '"noVersionBranches" in "' + PACKAGE_PATH + '" must be an array.' ); }
  return packageData;
}

/** Loads shared metadata from the default branch when the current branch has not been initialized.
 *
 * @param { Object } packageData
 * @param { string } branch
 * @param { string } defaultBranch
 */
function bootstrapSharedMetadata( packageData, branch, defaultBranch ) {
  if ( packageData.versionData.length || branch === defaultBranch ) return;
  const defaultPackage = JSON.parse( runCommand( 'git', [ 'show', 'origin/' + defaultBranch + ':' + PACKAGE_PATH ] ) );
  if ( !defaultPackage.versionData ) defaultPackage.versionData = [];
  if ( !defaultPackage.noVersionBranches ) defaultPackage.noVersionBranches = [];
  if ( !Array.isArray( defaultPackage.versionData ) ) { throw new Error( '"versionData" on the default branch must be an array.' ); }
  if ( !Array.isArray( defaultPackage.noVersionBranches ) ) { throw new Error( '"noVersionBranches" on the default branch must be an array.' ); }
  packageData.versionData = defaultPackage.versionData;
  packageData.noVersionBranches = defaultPackage.noVersionBranches;
}

/** Retrieves and parses the branch commit history.
 *
 * @returns { Array }
 */
function getCommits() {
  return runCommand( 'git', [ 'log', '--no-merges', '--format=%H%x09%ct%x09%cI%x09%s', 'HEAD' ] )
    .split( '\n' ).filter( Boolean ).map( line => {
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

/** Finds the most recent source commit by committer timestamp.
 *
 * @param { Array } commits
 * @returns { Object }
 */
function getLatestSourceCommit( commits ) {
  if ( !commits.length ) { throw new Error( 'No source commits were found for this branch.' ); }
  return commits.reduce( ( latest, commit ) => commit.timestamp > latest.timestamp ? commit : latest );
}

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
  if ( !versionData.length ) return;
  if ( !Array.isArray( versionData[ 0 ].releases ) || !versionData[ 0 ].releases.length ) { throw new Error( 'The latest version entry must contain at least one release timestamp.' ); }
  packageData.version = [ versionData.length, versionData[ 0 ].releases.length - 1, versionData[ 0 ].patches ].join( '.' );
}

/** Recalculates a branch entry's patch count and latest source commit metadata.
 *
 * @param { Object } entry
 * @param { Array } commits
 * @param { Object } core
 */
function updateBranchEntry( entry, commits, core ) {
  if ( !Array.isArray( entry.releases ) || !entry.releases.length ) { throw new Error( 'Version entry for "' + entry.branch + '" must contain at least one release timestamp.' ); }
  const releaseTimestamp = Date.parse( entry.releases[ entry.releases.length - 1 ] ) / 1000;
  if ( !Number.isFinite( releaseTimestamp ) ) { throw new Error( 'The latest release timestamp for "' + entry.branch + '" is invalid.' ); }
  let offsetPatches = entry.offsetPatches ?? 0;
  if ( !Number.isInteger( offsetPatches ) ) {
    core.warning( 'Ignoring non-integer (' + typeof offsetPatches + ') "offsetPatches" of " ' + offsetPatches + ' " for "' + entry.branch + '"' );
    offsetPatches = 0;
  }
  const latestCommit = getLatestSourceCommit( commits );
  entry.patches = commits.filter( commit => commit.timestamp > releaseTimestamp ).length + offsetPatches;
  entry.short = latestCommit.sha.slice( 0, 7 );
  entry.shortAt = latestCommit.isoTimestamp;
}

/** Updates the latest source commit metadata without recalculating patches.
 *
 * @param { Object } entry
 * @param { Array } commits
 */
function updateLatestCommit( entry, commits ) {
  const latestCommit = getLatestSourceCommit( commits );
  entry.short = latestCommit.sha.slice( 0, 7 );
  entry.shortAt = latestCommit.isoTimestamp;
}

/** Gets the UTC timestamp of the commit that triggered the workflow.
 *
 * @param { Object } context
 * @returns { string }
 */
function getTimestamp( context ) {
  const timestamp = runCommand( 'git', [ 'show', '-s', '--format=%cI', context.sha ] );
  return new Date( timestamp ).toISOString().replace( /\.\d{3}Z$/, 'Z' );
}

/** Writes package metadata to disk.
 *
 * @param { Object } packageData
 */
function savePackageData( packageData ) { fs.writeFileSync( PACKAGE_PATH, JSON.stringify( packageData, null, 2 ) + '\n' ); }

/** Commits and pushes package metadata when it has changed.
 *
 * @param { string } branch
 */
function commitPackageData( branch ) {
  runCommand( 'git', [ 'add', '--', PACKAGE_PATH ] );
  if ( !runCommand( 'git', [ 'status', '--porcelain', '--', PACKAGE_PATH ] ) ) return;
  runCommand( 'git', [ 'commit', '-m', MARKER + ' Update package version data' ] );
  runCommand( 'git', [ 'push', 'origin', branch ] );
}

/** Retrieves all remote branch names.
 *
 * @returns { Array }
 */
function getRemoteBranches() {
  const prefix = 'refs/remotes/origin/';
  return runCommand( 'git', [ 'for-each-ref', '--format=%(refname)', 'refs/remotes/origin' ] ).split( '\n' )
    .filter( ref => ref.startsWith( prefix ) && ref !== prefix + 'HEAD' ).map( ref => ref.slice( prefix.length ) ).filter( Boolean );
}

/** Synchronizes shared version metadata while preserving branch-specific package fields.
 *
 * @param { Object } packageData
 * @param { string } currentBranch
 * @param { Object } core
 */
function synchronizeBranches( packageData, currentBranch, core ) {
  commitPackageData( currentBranch );
  const branches = getRemoteBranches();
  branches.forEach( branch => {
    if ( !branch ) { core.info( 'Skipping remote branch returned without a name.' ); return; }
    if ( branch === currentBranch ) { return; }
    runCommand( 'git', [ 'checkout', '-B', branch, 'origin/' + branch ] );
    const branchPackage = getPackageData();
    branchPackage.versionData = JSON.parse( JSON.stringify( packageData.versionData ) );
    branchPackage.noVersionBranches = [ ...packageData.noVersionBranches ];
    updateVersion( branchPackage );
    savePackageData( branchPackage );
    commitPackageData( branch );
  } );
  runCommand( 'git', [ 'checkout', currentBranch ] );
}

/** Returns the marker identifying an untracked-branch issue.
 *
 * @param { string } branch
 * @returns { string }
 */
function getIssueMarker( branch ) { return ISSUE_MARKER + branch + ' -->'; }

/** Builds the untracked-branch issue body.
 *
 * @param { string } branch
 * @returns { string }
 */
function makeBranchIssueBody( branch ) {
  return [
    '## Untracked branch',
    '',
    'The repository contains the branch `' + branch + '`, but it is not listed in either `versionData` or `noVersionBranches`.',
    '',
    'Run the **Update Package Version Data** workflow manually from this branch and choose one of the following operations:',
    '- `major` to add the branch as a new major version.',
    '- `ignore` to add the branch to `noVersionBranches`.',
    '',
    getIssueMarker( branch )
  ].join( '\n' );
}

/** Creates or updates an issue for an untracked branch.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Array } issues
 * @param { Array } labels
 * @param { string } branch
 */
async function getOrCreateBranchIssue( github, context, issues, labels, branch ) {
  const { owner, repo } = context.repo;
  const marker = getIssueMarker( branch );
  const existing = issues.find( issue => !issue.pull_request && ( issue.body || '' ).includes( marker ) );
  const title = ( 'Untracked branch: ' + branch ).slice( 0, 256 );
  const body = makeBranchIssueBody( branch );
  if ( existing ) {
    const updates = {};
    if ( existing.title !== title ) updates.title = title;
    if ( existing.body !== body ) updates.body = body;
    if ( existing.state !== 'open' ) updates.state = 'open';
    if ( Object.keys( updates ).length ) { await github.rest.issues.update( { owner, repo, issue_number: existing.number, ...updates } ); }
    return;
  }
  await github.rest.issues.create( { owner, repo, title, body, labels } );
}

/** Closes an untracked-branch issue after the branch is resolved.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object | undefined } issue
 */
async function closeBranchIssue( github, context, issue ) {
  if ( !issue || issue.state === 'closed' ) return;
  await github.rest.issues.update( { ...context.repo, issue_number: issue.number, state: 'closed', state_reason: 'completed' } );
}

/** Creates issues for untracked branches and closes issues for resolved branches.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } packageData
 */
async function trackUntrackedBranches( github, context, packageData ) {
  const labels = await githubUtils.getLabels( github, context, VERSIONING_DEFINITIONS );
  const issues = await github.paginate( github.rest.issues.listForRepo, { ...context.repo, state: 'all', labels: 'versioning', per_page: 100 } );
  const tracked = new Set( packageData.versionData.map( entry => entry.branch ) );
  const ignored = new Set( packageData.noVersionBranches );
  const branches = getRemoteBranches();
  for ( const branch of branches ) {
    const issue = issues.find( item => !item.pull_request && ( item.body || '' ).includes( getIssueMarker( branch ) ) );
    if ( tracked.has( branch ) || ignored.has( branch ) ) { await closeBranchIssue( github, context, issue ); continue; }
    await getOrCreateBranchIssue( github, context, issues, labels, branch );
  }
}

/** Resolves the requested versioning operation for the current branch.
 *
 * @param { Object } packageData
 * @param { string } branch
 * @param { string } operation
 * @param { Object } core
 * @returns { Object }
 */
function getOperation( packageData, branch, operation, core ) {
  const { entry, isIgnored } = getBranchEntry( packageData, branch );
  const isTracked = Boolean( entry );
  if ( isTracked && isIgnored ) { throw new Error( 'Branch "' + branch + '" cannot be both tracked and ignored.' ); }
  const result = { branch, operation, status: 'ready' };
  const res = {
    createMinor: ' it before creating a minor release.',
    ignored: 'Branch "' + branch + '" is' + ( isIgnored ? ' already ' : ' ' ) + 'ignored.',
    MoI: ' "major" or "ignore" ',
    tracked: 'Branch "' + branch + '" is already tracked.',
    untracked: 'Branch "' + branch + '" is untracked.',
  };
  switch ( operation ) {
    case 'automatic': case 'manual':
      if ( !isTracked && !isIgnored ) { throw new Error( res.untracked + ' Run the workflow manually and select' + res.MoI + 'to resolve it.' ); }
      if ( isIgnored ) { result.status = 'skipped'; result.message = res.ignored + ' No version metadata changes are needed.'; }
      else { result.action = 'recalculate'; result.message = 'Recalculating version metadata for "' + branch + '".'; }
      break;
    case 'minor':
      if ( !isTracked ) {
        if ( isIgnored ) { throw new Error( res.ignored + ' Select "major" to promote' + res.createMinor ); }
        else { throw new Error( res.untracked + ' Select' + res.MoI + 'to resolve' + res.createMinor ); }
      }
      result.action = 'release';
      result.message = 'Creating a new minor release for "' + branch + '".';
      break;
    case 'major':
      if ( isTracked ) { throw new Error( res.tracked + ' It cannot be promoted to another major version.' ); }
      result.action = 'promote';
      result.removeIgnored = isIgnored;
      result.message = 'Promoting "' + branch + '" to a new major version.';
      break;
    case 'ignore':
      if ( isTracked ) { throw new Error( res.tracked + ' Remove it from "versionData" manually before ignoring it.' ); }
      if ( isIgnored ) { result.status = 'skipped'; result.message = res.ignored; }
      else { result.action = 'ignore'; result.message = 'Adding "' + branch + '" to "noVersionBranches".'; }
      break;
    default: throw new Error( 'Unknown versioning operation "' + operation + '".' );
  }
  core.info( result.message );
  return result;
}

/** Runs the version metadata workflow.
 *
 * @param { Object } options
 * @param { Object } options.github
 * @param { Object } options.context
 * @param { Object } options.core
 * @returns { Promise< Object > }
 */
async function run( { github, context, core } ) {
  const branch = context.ref.replace( /^refs\/heads\//, '' );
  const defaultBranch = context.payload.repository?.default_branch || branch;
  runCommand( 'git', [ 'fetch', 'origin', '--prune' ] );
  const packageData = getPackageData();
  bootstrapSharedMetadata( packageData, branch, defaultBranch );
  const operation = context.payload.inputs?.operation || 'automatic';
  let result;
  try { result = getOperation( packageData, branch, operation, core ); }
  catch ( error ) {
    const { entry, isIgnored } = getBranchEntry( packageData, branch );
    if ( !entry && !isIgnored ) { await trackUntrackedBranches( github, context, packageData ); }
    throw error;
  }
  if ( result.action ) {
    const commits = result.action === 'ignore' ? [] : getSourceCommits( getCommits() );
    const { entry } = getBranchEntry( packageData, branch );
    switch ( result.action ) {
      case 'recalculate': updateBranchEntry( entry, commits, core ); break;
      case 'release':
        entry.releases.push( getTimestamp( context ) );
        entry.patches = 0;
        if ( Object.hasOwn( entry, 'offsetPatches' ) ) entry.offsetPatches = 0;
        updateLatestCommit( entry, commits );
        break;
      case 'promote':
        packageData.noVersionBranches = packageData.noVersionBranches.filter( ignored => ignored !== branch );
        const latestCommit = getLatestSourceCommit( commits );
        packageData.versionData.unshift( {
          branch,
          patches: 0,
          releases: [ getTimestamp( context ) ],
          short: latestCommit.sha.slice( 0, 7 ),
          shortAt: latestCommit.isoTimestamp,
        } );
        break;
      case 'ignore':
        if ( !packageData.noVersionBranches.includes( branch ) ) packageData.noVersionBranches.push( branch );
        break;
    }
  }
  updateVersion( packageData );
  savePackageData( packageData );
  synchronizeBranches( packageData, branch, core );
  await trackUntrackedBranches( github, context, packageData );
  return result;
}

module.exports = { run };
