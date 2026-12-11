'use strict';

const fs = require( 'node:fs' );
const path = require( 'node:path' );

const ACTION_LABELS = [ 'actions', 'dependency tracking' ];
const ISSUE_MARKER = '<!-- action-tracking:';
const ISSUE_PR_START = '<!-- action-tracking-prs:start -->';
const ISSUE_PR_END = '<!-- action-tracking-prs:end -->';
const PR_ISSUE_START = '<!-- action-tracking-issues:start -->';
const PR_ISSUE_END = '<!-- action-tracking-issues:end -->';

/** Parses a stable semantic version reference.
 *
 * @param { string } ref
 * @returns { Object | null }
 */
function parseVersion( ref ) {
  const match = ref.match( /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/ );
  if ( !match ) return null;
  return {
    major: Number( match[ 1 ] ),
    minor: Number( match[ 2 ] || 0 ),
    patch: Number( match[ 3 ] || 0 ),
    precision: match[ 3 ] !== undefined ? 3 : match[ 2 ] !== undefined ? 2 : 1
  };
}

/** Compares two semantic versions.
 *
 * @param { Object } a
 * @param { Object } b
 * @returns { number }
 */
function compareVersions( a, b ) { return a.major - b.major || a.minor - b.minor || a.patch - b.patch; }

/** Compares a release against a reference's precision.
 *
 * @param { Object } release
 * @param { Object } reference
 * @returns { number }
 */
function compareAtPrecision( release, reference ) {
  if ( release.major !== reference.major ) { return release.major - reference.major; }
  if ( reference.precision < 2 ) return 0;
  if ( release.minor !== reference.minor ) { return release.minor - reference.minor; }
  if ( reference.precision < 3 ) return 0;
  return release.patch - reference.patch;
}

/** Checks whether a reference already tracks the latest release.
 *
 * @param { string } ref
 * @param { string } latest
 * @returns { boolean }
 */
function isCurrent( ref, latest ) {
  const reference = parseVersion( ref );
  const release = parseVersion( latest );
  return Boolean( reference && release ) && compareAtPrecision( release, reference ) === 0;
}

/** Extracts the action path and repository from a uses reference.
 *
 * @param { string } ref
 * @returns { Object | null }
 */
function parseAction( ref ) {
  const separator = ref.lastIndexOf( '@' );
  if ( separator < 1 ) return null;
  const actionPath = ref.slice( 0, separator );
  const version = ref.slice( separator + 1 );
  const parts = actionPath.split( '/' );
  if ( parts.length < 2 || actionPath.startsWith( '.' ) ) return null;
  const repo = parts.slice( 0, 2 ).join( '/' );
  return { key: actionPath.toLowerCase(), path: actionPath, repo, refs: new Set( [ version ] ) };
}

/** Adds a uses reference to the action collection.
 *
 * @param { Map } actions
 * @param { string } ref
 */
function addAction( actions, ref ) {
  const action = parseAction( ref );
  if ( !action ) return;
  const existing = actions.get( action.key );
  if ( existing ) { existing.refs.add( [ ...action.refs ][ 0 ] ); return; }
  actions.set( action.key, action );
}

/** Finds GitHub Actions references in workflow content.
 *
 * @param { string } content
 * @param { Map } actions
 */
function findActions( content, actions ) {
  const expression = /^\s*uses:\s*['"]?([^'"\s#]+)['"]?/gm;
  let match;
  while ( ( match = expression.exec( content ) ) !== null ) { addAction( actions, match[ 1 ] ); }
}

/** Scans workflow YAML files for referenced actions.
 *
 * @returns { Map }
 */
function scanWorkflows() {
  const workflowPath = path.join( process.cwd(), '.github', 'workflows' );
  const actions = new Map();

  /** Recursively scans a workflow directory.
   *
   * @param { string } directory
   */
  function scanDirectory( directory ) {
    fs.readdirSync( directory, { withFileTypes: true } ).forEach( entry => {
      const entryPath = path.join( directory, entry.name );
      if ( entry.isDirectory() ) { scanDirectory( entryPath ); return; }
      if ( !entry.isFile() || !/\.ya?ml$/i.test( entry.name ) ) return;
      findActions( fs.readFileSync( entryPath, 'utf8' ), actions );
    } );
  }
  scanDirectory( workflowPath );
  return actions;
}

/** Retrieves stable semantic version tags for an action repository.
 *
 * @param { Object } github
 * @param { string } repo
 * @returns { Promise< Array > }
 */
async function getTags( github, repo ) {
  const [ owner, name ] = repo.split( '/' );
  const tags = await github.paginate( github.rest.repos.listTags, { owner, repo: name, per_page: 100 } );
  return tags
    .filter( tag => parseVersion( tag.name ) )
    .sort( ( a, b ) => compareVersions( parseVersion( a.name ), parseVersion( b.name ) ) );
}

/** Builds the release progression after the currently used references.
 *
 * @param { Array } refs
 * @param { Array } tags
 * @returns { Array }
 */
function getHistory( refs, tags ) {
  const history = new Set();
  refs.forEach( ref => {
    const reference = parseVersion( ref );
    if ( !reference ) return;
    tags.forEach( tag => {
      const release = parseVersion( tag.name );
      if ( compareAtPrecision( release, reference ) > 0 ) { history.add( tag.name ); }
    } );
  } );
  return [ ...history ].sort( ( a, b ) => compareVersions( parseVersion( a ), parseVersion( b ) ) );
}

/** Returns the marker identifying an action's tracking issue.
 *
 * @param { string } key
 * @returns { string }
 */
function getIssueMarker( key ) { return ISSUE_MARKER + key + ' -->'; }

/** Extracts the content between two block markers.
 *
 * @param { string } body
 * @param { string } start
 * @param { string } end
 * @returns { string }
 */
function getBlockContent( body, start, end ) {
  const startIndex = body.indexOf( start );
  const endIndex = body.indexOf( end );
  if ( startIndex < 0 || endIndex < 0 || endIndex < startIndex ) { return ''; }
  return body.slice( startIndex + start.length, endIndex ).trim();
}

/** Replaces a marked block while preserving surrounding content.
 *
 * @param { string } body
 * @param { string } start
 * @param { string } end
 * @param { string } content
 * @returns { string }
 */
function replaceBlock( body, start, end, content ) {
  const startIndex = body.indexOf( start );
  const endIndex = body.indexOf( end );
  const replacement = start + '\n' + content + '\n' + end;
  if ( startIndex < 0 || endIndex < 0 || endIndex < startIndex ) { return ( body.trim() + '\n\n' +  replacement ).trim(); }
  return ( body.slice( 0, startIndex ) + replacement + body.slice( endIndex + end.length ) ).trim();
}

/** Builds the tracking issue title.
 *
 * @param { Object } action
 * @param { string } latest
 * @returns { string }
 */
function makeIssueTitle( action, latest ) {
  const refs = [ ...action.refs ].sort().join( ',' );
  const title = action.path + '@' + refs + '/' + latest;
  return title.length > 250 ? title.slice( 0, 247 ) + '…' : title;
}

/** Builds the tracking issue body while preserving PR references.
 *
 * @param { Object } action
 * @param { string } latest
 * @param { Array } history
 * @param { string } existingBody
 * @returns { string }
 */
function makeIssueBody( action, latest, history, existingBody = '' ) {
  const currentRefs = [ ...action.refs ].sort();
  const prReferences = getBlockContent( existingBody, ISSUE_PR_START, ISSUE_PR_END );
  const lines = [
    '## Action',
    '',
    '\\' + action.path + '\\',
    '',
    '## Current references',
    '',
    ...currentRefs.map( ref => '- \\' + ref + '\\' ),
    '',
    '## Available release progression',
    '',
    history.length ? history.join( ' → ' ) : 'No newer stable releases found.',
    '',
    'Latest stable release: \\' + latest + '\\',
    '',
    getIssueMarker( action.key ),
    '',
    ISSUE_PR_START,
    prReferences,
    ISSUE_PR_END,
  ];
  return lines.join( '\n' );
}

/** Ensures the tracking labels exist in the repository.
 *
 * @param { Object } github
 * @param { Object } context
 */
async function ensureLabels( github, context ) {
  const { owner, repo } = context.repo;
  const labels = await github.paginate( github.rest.issues.listLabelsForRepo, { owner, repo, per_page: 100 } );
  const existing = new Set( labels.map( label => label.name ) );
  const definitions = [
    { name: 'actions', color: '0366d6', description: 'GitHub Actions tracking' },
    { name: 'dependency tracking', color: '5319e7', description: 'Dependency release tracking' }
  ];
  for ( const label of definitions ) {
    if ( existing.has( label.name ) ) continue;
    try { await github.rest.issues.createLabel( { owner, repo, ...label } ); }
    catch ( error ) { if ( error.status !== 422 ) throw error; }
  }
}

/** Finds an existing issue for an action path.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { string } key
 * @returns { Promise< Object | null > }
 */
async function findIssue( github, context, key ) {
  const { owner, repo } = context.repo;
  const issues = await github.paginate( github.rest.issues.listForRepo, { owner, repo, state: 'all', labels: 'dependency tracking', per_page: 100 } );
  const marker = getIssueMarker( key );
  return issues.find( issue => !issue.pull_request && ( issue.body || '' ).includes( marker ) ) || null;
}

/** Creates or updates an action tracking issue.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } action
 * @param { string } latest
 * @param { Array } history
 * @param { Object | null } existing
 * @returns { Promise< Object > }
 */
async function getOrCreateIssue( github, context, action, latest, history, existing ) {
  const { owner, repo } = context.repo;
  const title = makeIssueTitle( action, latest );
  const body = makeIssueBody( action, latest, history, existing?.body || '' );
  if ( existing ) {
    const updates = {};
    if ( existing.title !== title ) updates.title = title;
    if ( existing.body !== body ) updates.body = body;
    if ( existing.state !== 'open' ) updates.state = 'open';
    if ( Object.keys( updates ).length ) {
      const result = await github.rest.issues.update( { owner, repo, issue_number: existing.number, ...updates } );
      return result.data;
    }
    return existing;
  }
  const result = await github.rest.issues.create( { owner, repo, title, body, labels: ACTION_LABELS } );
  return result.data;
}

/**Closes an issue when its action reference is current.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object | null } issue
 */
async function closeResolvedIssue( github, context, issue ) {
  if ( !issue || issue.state === 'closed' ) return;
  await github.rest.issues.update( { ...context.repo, issue_number: issue.number, state: 'closed', state_reason: 'completed' } );
}

/** Checks an action's references and updates its tracking issue.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } action
 * @param { Object } core
 * @returns { Promise< Object | null > }
 */
async function processAction( github, context, action, core ) {
  const tags = await getTags( github, action.repo );
  if ( !tags.length ) { core.warning( 'No stable semantic version tags found for' + action.repo + '.' ); return null; }
  const refs = [ ...action.refs ];
  const releaseRefs = refs.filter( ref => parseVersion( ref ) );
  if ( !releaseRefs.length ) { core.warning( 'No recognizable release references found for' + action.path + ': ' + refs.join( ', ' ) ); return null; }
  refs.filter( ref => !parseVersion( ref ) ).forEach( ref => {
    core.warning( 'Skipping unsupported release reference ' + action.path + '@' + ref + '.' );
  } );
  const latest = tags[ tags.length - 1 ].name;
  const needsUpdate = releaseRefs.some( ref => !isCurrent( ref, latest ) );
  const existing = await findIssue( github, context, action.key );
  if ( !needsUpdate ) { await closeResolvedIssue( github, context, existing ); return null; }
  const history = getHistory( releaseRefs, tags );
  return getOrCreateIssue( github, context, action, latest, history, existing );
}

/** Extracts changed action references from a Dependabot PR.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } pullRequest
 * @returns { Promise< Map > }
 */
async function getChangedActions( github, context, pullRequest ) {
  const { owner, repo } = context.repo;
  const files = await github.paginate( github.rest.pulls.listFiles, { owner, repo, pull_number: pullRequest.number, per_page: 100 } );
  const actions = new Map();
  files.forEach( file => {
    if ( !file.patch ) return;
    file.patch.split( '\n' ).forEach( line => {
      if ( !/^[+-]\s*uses:/i.test( line ) ) return;
      if ( line.startsWith( '+++' ) || line.startsWith( '---' ) ) return;
      const match = line.match( /^[+-]\s*uses:\s*['"]?([^'"\s#]+)['"]?/i );
      if ( match ) addAction( actions, match[ 1 ] );
    } );
  } );
  return actions;
}

/** Updates an action issue with a Dependabot PR reference.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } issue
 * @param { Object } pullRequest
 * @param { string } status
 */
async function updateIssuePR( github, context, issue, pullRequest, status ) {
  const { owner, repo } = context.repo;
  const body = issue.body || '';
  const existing = getBlockContent( body, ISSUE_PR_START, ISSUE_PR_END );
  const entries = existing ? existing.split( '\n' ) : [];
  const marker = '<!-- pr:' + pullRequest.number + ' -->';
  const retained = entries.filter( entry => !entry.includes( marker ) );
  retained.push( '- [#' + pullRequest.number + '](' + pullRequest.html_url + ') — ' + status + ' ' + marker );
  const updatedBody = replaceBlock( body, ISSUE_PR_START, ISSUE_PR_END, retained.join( '\n' ) );
  if ( updatedBody === body ) return;
  await github.rest.issues.update( { owner, repo, issue_number: issue.number, body: updatedBody } );
  issue.body = updatedBody;
}

/** Adds the related tracking issues to a Dependabot PR body.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } pullRequest
 * @param { Array } issues
 */
async function updatePRBody( github, context, pullRequest, issues ) {
  const entries = issues.map( issue => '- [#' + issue.number + '](' + issue.html_url + ') — ' + issue.title );
  const body = replaceBlock( pullRequest.body || '', PR_ISSUE_START, PR_ISSUE_END, entries.join( '\n' ) );
  if ( body === ( pullRequest.body || '' ) ) return;
  await github.rest.pulls.update( { ...context.repo, pull_number: pullRequest.number, body } );
}

/** Processes a Dependabot PR and links its related tracking issues.
 *
 * @param { Object } github
 * @param { Object } context
 * @param { Object } core
 */
async function processDependabotPR( github, context, core ) {
  const pullRequest = context.payload.pull_request;
  if ( pullRequest.user.login !== 'dependabot[bot]' ) return;
  const changed = await getChangedActions( github, context, pullRequest );
  const currentActions = scanWorkflows();
  const issues = [];
  for ( const [ key ] of changed ) {
    const action = currentActions.get( key );
    if ( !action ) continue;
    let issue = await findIssue( github, context, key );
    if ( !issue ) { issue = await processAction( github, context, action, core ); }
    if ( !issue ) continue;
    const status = pullRequest.merged ? 'merged' : pullRequest.state === 'closed' ? 'closed without merging' : 'open';
    await updateIssuePR( github, context, issue, pullRequest, status );
    issues.push( issue );
    if ( pullRequest.merged ) { await processAction( github, context, action, core ); }
  }
  if ( pullRequest.state === 'open' && issues.length ) { await updatePRBody( github, context, pullRequest, issues ); }
}

/** Runs scheduled tracking or handles a Dependabot PR event.
 *
 * @param { Object } options
 * @param { Object } options.github
 * @param { Object } options.context
 * @param { Object } options.core
 */
async function run( { github, context, core } ) {
  await ensureLabels( github, context );
  if ( context.eventName === 'pull_request' ) { await processDependabotPR( github, context, core ); return; }
  const actions = scanWorkflows();
  for ( const action of actions.values() ) { await processAction( github, context, action, core ); }
}

module.exports = { run };
