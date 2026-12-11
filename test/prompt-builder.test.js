const { createGeneralPrompt } = require('../src/prompt-builder');
const promptBuilder = require('../src/prompt-builder');

// Mock @actions/core to suppress warnings during tests
jest.mock('@actions/core', () => ({
  warning: jest.fn(),
  error: jest.fn(),
  debug: jest.fn()
}));

const mockContext = {
  payload: {
    repository: {
      name: 'test-repo',
      owner: { login: 'test-owner' },
      html_url: 'https://github.com/test-owner/test-repo'
    },
    issue: {
      number: 1,
      pull_request: null
    },
    pull_request: null,
    comment: {
      id: 123,
      body: '@awsapm test',
      user: { login: 'test-user' },
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z'
    }
  },
  repo: {
    owner: 'test-owner',
    repo: 'test-repo'
  },
  eventName: 'issue_comment'
};

const mockRepoInfo = {
  name: 'test-repo',
  owner: 'test-owner',
  description: 'Test repository',
  language: 'JavaScript',
  size: 1024,
  fileCount: 50,
  topics: ['test', 'javascript'],
  hasReadme: true
};

// Mock @actions/github
jest.mock('@actions/github', () => ({
  get context() {
    return mockContext;
  }
}));

describe('prompt-builder', () => {
  let originalEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('createGeneralPrompt', () => {
    test('includes user input in prompt', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'analyze this issue');
      expect(prompt).toContain('analyze this issue');
    });

    test('includes result marker instruction', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('🎯 **Application observability for AWS Investigation Result**');
      expect(prompt).toContain('CRITICAL!');
      expect(prompt).toContain('first line of your response');
    });

    test('includes AWS observability context', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('Application observability for AWS');
      expect(prompt).toContain('CloudWatch');
    });

    test('includes custom prompt when provided', async () => {
      process.env.CUSTOM_PROMPT = 'Focus on security vulnerabilities';
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'analyze code');
      expect(prompt).toContain('Focus on security vulnerabilities');
    });

    test('works without custom prompt', async () => {
      delete process.env.CUSTOM_PROMPT;
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toBeDefined();
      expect(prompt.length).toBeGreaterThan(0);
    });

    test('includes repository context', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('test-repo');
    });

    test('includes response guidelines', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('SHORT and CONCISE');
      expect(prompt).toContain('bullet points');
    });

    test('includes PR creation guidelines', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('When to Create Pull Requests');
      expect(prompt).toContain('fix issues');
      expect(prompt).toContain('create a PR');
      expect(prompt).toContain('Do NOT create PRs when');
    });

    test('includes MCP tool capabilities', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('CAPABILITIES');
      expect(prompt).toContain('What You CAN Do');
    });

    test('handles empty user input', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, '');
      expect(prompt).toBeDefined();
      expect(prompt).toContain('🎯 **Application observability for AWS Investigation Result**');
    });

    test('handles multiline user input', async () => {
      const userInput = `Line 1
Line 2
Line 3`;
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, userInput);
      expect(prompt).toContain('Line 1');
      expect(prompt).toContain('Line 2');
      expect(prompt).toContain('Line 3');
    });
  });

  describe('system prompt structure', () => {
    test('has clear sections', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('IMPORTANT CLARIFICATIONS');
      expect(prompt).toContain('RESPONSE FORMAT REQUIREMENTS');
      expect(prompt).toContain('CAPABILITIES');
    });

    test('includes investigation guidelines', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('AWS');
      expect(prompt).toContain('trace');
    });

    test('includes PR workflow steps', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('Step 1:');
      expect(prompt).toContain('Step 2:');
      expect(prompt).toContain('Step 3:');
      expect(prompt).toContain('create_branch');
      expect(prompt).toContain('create_or_update_file');
      expect(prompt).toContain('create_pull_request');
    });

    test('specifies response format', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('Maximum 3-5 main points');
    });
  });

  describe('custom prompt integration', () => {
    test('appends custom prompt to system instructions', async () => {
      process.env.CUSTOM_PROMPT = 'Additional instruction';
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'user query');
      const customPromptIndex = prompt.indexOf('Additional instruction');
      const userQueryIndex = prompt.indexOf('user query');
      expect(customPromptIndex).toBeGreaterThan(0);
      expect(customPromptIndex).toBeLessThan(userQueryIndex);
    });

    test('handles multiline custom prompt', async () => {
      process.env.CUSTOM_PROMPT = `Line 1 of custom
Line 2 of custom`;
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('Line 1 of custom');
      expect(prompt).toContain('Line 2 of custom');
    });

    test('handles empty custom prompt gracefully', async () => {
      process.env.CUSTOM_PROMPT = '';
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toBeDefined();
    });
  });

  describe('prompt consistency', () => {
    test('generates consistent prompt for same input', async () => {
      const prompt1 = await createGeneralPrompt(mockContext, mockRepoInfo, 'test input');
      const prompt2 = await createGeneralPrompt(mockContext, mockRepoInfo, 'test input');
      expect(prompt1).toBe(prompt2);
    });

    test('generates different prompts for different inputs', async () => {
      const prompt1 = await createGeneralPrompt(mockContext, mockRepoInfo, 'input 1');
      const prompt2 = await createGeneralPrompt(mockContext, mockRepoInfo, 'input 2');
      expect(prompt1).not.toBe(prompt2);
    });

    test('uses fallback branch name when not provided', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).toContain('awsapm-branch');
    });

    test('uses provided branch name when supplied', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test', 'test-token', 'custom-branch-123');
      expect(prompt).toContain('custom-branch-123');
      expect(prompt).not.toContain('awsapm-branch');
    });
  });

  describe('PR context handling', () => {
    test('includes PR context when available', async () => {
      const prContext = {
        ...mockContext,
        payload: {
          ...mockContext.payload,
          pull_request: {
            number: 123,
            title: 'Test PR',
            body: 'PR description',
            html_url: 'https://github.com/test-owner/test-repo/pull/123'
          }
        }
      };
      const prompt = await createGeneralPrompt(prContext, mockRepoInfo, 'test');
      expect(prompt).toBeDefined();
    });

    test('handles issue context when available', async () => {
      const issueContext = {
        ...mockContext,
        payload: {
          ...mockContext.payload,
          issue: {
            number: 456,
            title: 'Test Issue',
            body: 'Issue description',
            html_url: 'https://github.com/test-owner/test-repo/issues/456'
          }
        }
      };
      const prompt = await createGeneralPrompt(issueContext, mockRepoInfo, 'test');
      expect(prompt).toBeDefined();
    });

    test('handles missing PR and issue gracefully', async () => {
      const minimalContext = {
        ...mockContext,
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: null
        }
      };
      const prompt = await createGeneralPrompt(minimalContext, mockRepoInfo, 'test');
      expect(prompt).toBeDefined();
      expect(prompt).toContain('test');
    });
  });

  describe('repository info handling', () => {
    test('handles minimal repo info', async () => {
      const minimalRepoInfo = {
        name: 'test-repo',
        owner: 'test-owner'
      };
      const prompt = await createGeneralPrompt(mockContext, minimalRepoInfo, 'test');
      expect(prompt).toBeDefined();
      expect(prompt).toContain('test-repo');
    });

    test('handles null repo info gracefully', async () => {
      const prompt = await createGeneralPrompt(mockContext, null, 'test');
      expect(prompt).toBeDefined();
    });

    test('handles undefined repo info gracefully', async () => {
      const prompt = await createGeneralPrompt(mockContext, undefined, 'test');
      expect(prompt).toBeDefined();
    });
  });

  describe('event type handling', () => {
    test('handles pull_request_review_comment event', async () => {
      const reviewCommentContext = {
        ...mockContext,
        eventName: 'pull_request_review_comment',
        payload: {
          ...mockContext.payload,
          comment: { body: 'Review comment' },
          pull_request: { number: 123 }
        }
      };

      const prompt = await createGeneralPrompt(reviewCommentContext, mockRepoInfo, 'test');
      expect(prompt).toContain('REVIEW_COMMENT');
      expect(prompt).toContain('PR review comment with trigger phrase');
    });

    test('handles pull_request_review event', async () => {
      const reviewContext = {
        ...mockContext,
        eventName: 'pull_request_review',
        payload: {
          ...mockContext.payload,
          review: { body: 'Approval review' },
          pull_request: { number: 123 }
        }
      };

      const prompt = await createGeneralPrompt(reviewContext, mockRepoInfo, 'test');
      expect(prompt).toContain('PR_REVIEW');
      expect(prompt).toContain('PR review with trigger phrase');
    });

    test('handles issues event', async () => {
      const issuesContext = {
        ...mockContext,
        eventName: 'issues',
        payload: {
          ...mockContext.payload,
          issue: { body: 'New issue body', number: 456 }
        }
      };

      const prompt = await createGeneralPrompt(issuesContext, mockRepoInfo, 'test');
      expect(prompt).toContain('ISSUE_CREATED');
      expect(prompt).toContain('new issue with trigger phrase in body');
    });
  });

  describe('PR diff context integration', () => {
    test('includes changed files section when PR has changes', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: [] })
          },
          repos: {
            getCommit: jest.fn().mockResolvedValue({
              data: { commit: { committer: { date: '2024-12-31T00:00:00Z' } } }
            }),
            compareCommits: jest.fn().mockResolvedValue({
              data: {
                total_commits: 1,
                files: [
                  {
                    filename: 'src/test.js',
                    status: 'modified',
                    additions: 10,
                    deletions: 5,
                    patch: '@@ -1,5 +1,10 @@\n+added line'
                  }
                ]
              }
            })
          }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: {
            number: 123,
            head: { sha: 'headsha1234567890' },
            base: { sha: 'basesha1234567890' }
          }
        }
      };

      const prompt = await createGeneralPrompt(prContext, mockRepoInfo, 'test', 'test-token');
      expect(prompt).toContain('<changed_files>');
      expect(prompt).toContain('src/test.js');
      expect(prompt).toContain('modified');
      expect(prompt).toContain('Additions: +10');
      expect(prompt).toContain('Deletions: -5');
      // The analyzed snapshot must be identifiable from the prompt.
      expect(prompt).toContain('headsha1234567890');
      expect(prompt).toContain('basesha1234567890');
    });

    test('does not include changed files when no PR context', async () => {
      const prompt = await createGeneralPrompt(mockContext, mockRepoInfo, 'test');
      expect(prompt).not.toContain('<changed_files>');
    });

    test('omits the diff when the PR head moved at or after the authorizing event', async () => {
      // Regression: the diff is the same attacker-mutable live state that comments
      // were. A push landing after the maintainer's trigger must not reach the prompt.
      const github = require('@actions/github');
      const compareCommits = jest.fn();
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: { listComments: jest.fn().mockResolvedValue({ data: [] }) },
          pulls: {
            get: jest.fn().mockResolvedValue({
              data: { head: { sha: 'latepush' }, base: { sha: 'basesha' } }
            })
          },
          repos: {
            // trigger comment is at 2025-01-01T00:00:00Z
            getCommit: jest.fn().mockResolvedValue({
              data: { commit: { committer: { date: '2025-01-01T00:00:10Z' } } }
            }),
            compareCommits
          }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: { number: 123, pull_request: { url: 'https://example.invalid/pull/123' } }
        }
      };

      const prompt = await createGeneralPrompt(prContext, mockRepoInfo, 'test', 'test-token');
      // The diff is withheld, and the agent is told so.
      expect(prompt).toContain('intentionally NOT included');
      expect(prompt).not.toContain('```diff');
      expect(compareCommits).not.toHaveBeenCalled();
    });

    // GitHub's compare endpoint caps `files` at 300 and reports no total, so a
    // full-length response is the only truncation signal available. Mocking 301
    // files would test a response the API cannot produce.
    const mockDiffOfSize = (n) => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: { listComments: jest.fn().mockResolvedValue({ data: [] }) },
          repos: {
            getCommit: jest.fn().mockResolvedValue({
              data: { commit: { committer: { date: '2024-12-31T00:00:00Z' } } }
            }),
            compareCommits: jest.fn().mockResolvedValue({
              data: {
                total_commits: 1,
                files: Array.from({ length: n }, (_, i) => ({
                  filename: `f${i}.js`, status: 'modified', additions: 1, deletions: 0, patch: '+x'
                }))
              }
            })
          }
        }
      }));
      return {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: { number: 1, head: { sha: 'h' }, base: { sha: 'b' } }
        }
      };
    };

    test('marks a capped diff instead of presenting it as complete', async () => {
      const prompt = await createGeneralPrompt(mockDiffOfSize(300), mockRepoInfo, 'test', 'test-token');
      expect(prompt).toContain('truncated');
      expect(prompt).toContain('not the complete change set');
    });

    test('does not claim truncation for a diff under the cap', async () => {
      const prompt = await createGeneralPrompt(mockDiffOfSize(299), mockRepoInfo, 'test', 'test-token');
      expect(prompt).toContain('<changed_files>');
      expect(prompt).not.toContain('not the complete change set');
    });
  });

  describe('getEventTriggerTime', () => {
    const { getEventTriggerTime } = require('../src/prompt-builder');

    test('returns comment created_at for issue_comment event', () => {
      const context = {
        eventName: 'issue_comment',
        payload: {
          comment: { created_at: '2025-01-01T00:00:00Z' }
        }
      };
      expect(getEventTriggerTime(context)).toBe('2025-01-01T00:00:00Z');
    });

    test('returns review submitted_at for pull_request_review event', () => {
      const context = {
        eventName: 'pull_request_review',
        payload: {
          review: { submitted_at: '2025-01-02T00:00:00Z' }
        }
      };
      expect(getEventTriggerTime(context)).toBe('2025-01-02T00:00:00Z');
    });

    test('returns comment created_at for pull_request_review_comment event', () => {
      const context = {
        eventName: 'pull_request_review_comment',
        payload: {
          comment: { created_at: '2025-01-03T00:00:00Z' }
        }
      };
      expect(getEventTriggerTime(context)).toBe('2025-01-03T00:00:00Z');
    });

    test('returns issue updated_at for issues event', () => {
      const context = {
        eventName: 'issues',
        payload: {
          issue: {
            created_at: '2025-01-01T00:00:00Z',
            updated_at: '2025-01-04T00:00:00Z'
          }
        }
      };
      // updated_at reflects the open/assign/edit moment that authorized the run
      expect(getEventTriggerTime(context)).toBe('2025-01-04T00:00:00Z');
    });

    test('falls back to issue created_at for issues event without updated_at', () => {
      const context = {
        eventName: 'issues',
        payload: {
          issue: { created_at: '2025-01-01T00:00:00Z' }
        }
      };
      expect(getEventTriggerTime(context)).toBe('2025-01-01T00:00:00Z');
    });

    test('returns undefined for unknown event types', () => {
      const context = {
        eventName: 'push',
        payload: {}
      };
      expect(getEventTriggerTime(context)).toBeUndefined();
    });

    test('returns undefined when comment is missing', () => {
      const context = {
        eventName: 'issue_comment',
        payload: {}
      };
      expect(getEventTriggerTime(context)).toBeUndefined();
    });
  });

  describe('filterCommentsByTriggerTime', () => {
    const { filterCommentsByTriggerTime } = require('../src/prompt-builder');

    const triggerTime = '2025-01-01T12:00:00Z';

    test('fails closed when no trigger time is provided', () => {
      // The guard lives in the filter itself, not only at the call site, so a
      // future caller cannot reopen the fail-open hole from V2337707056.
      const comments = [
        { createdAt: '2025-01-01T10:00:00Z', body: 'Comment 1' },
        { createdAt: '2025-01-01T11:00:00Z', body: 'Comment 2' }
      ];
      expect(filterCommentsByTriggerTime(comments, null)).toEqual([]);
      expect(filterCommentsByTriggerTime(comments, undefined)).toEqual([]);
      expect(filterCommentsByTriggerTime(comments, '')).toEqual([]);
    });

    test('fails closed when the trigger time is malformed', () => {
      const comments = [{ createdAt: '2025-01-01T10:00:00Z', body: 'Comment 1' }];
      expect(filterCommentsByTriggerTime(comments, 'not-a-date')).toEqual([]);
      expect(filterCommentsByTriggerTime(comments, {})).toEqual([]);
    });

    test('filters out comments created at or after trigger time', () => {
      const comments = [
        { createdAt: '2025-01-01T10:00:00Z', body: 'Before' },
        { createdAt: '2025-01-01T12:00:00Z', body: 'At trigger' },
        { createdAt: '2025-01-01T13:00:00Z', body: 'After' }
      ];
      const filtered = filterCommentsByTriggerTime(comments, triggerTime);
      expect(filtered).toHaveLength(1);
      expect(filtered[0].body).toBe('Before');
    });

    test('filters out edited comments where edit occurred at or after trigger', () => {
      const comments = [
        {
          createdAt: '2025-01-01T10:00:00Z',
          updatedAt: '2025-01-01T13:00:00Z',
          body: 'Edited after trigger'
        },
        {
          createdAt: '2025-01-01T10:00:00Z',
          updatedAt: '2025-01-01T11:00:00Z',
          body: 'Edited before trigger'
        }
      ];
      const filtered = filterCommentsByTriggerTime(comments, triggerTime);
      expect(filtered).toHaveLength(1);
      expect(filtered[0].body).toBe('Edited before trigger');
    });

    test('includes comments without updatedAt field', () => {
      const comments = [
        { createdAt: '2025-01-01T10:00:00Z', body: 'No edit' }
      ];
      const filtered = filterCommentsByTriggerTime(comments, triggerTime);
      expect(filtered).toHaveLength(1);
    });

    test('handles empty comment array', () => {
      expect(filterCommentsByTriggerTime([], triggerTime)).toEqual([]);
    });
  });

  describe('formatConversationHistory', () => {
    const { formatConversationHistory } = require('../src/prompt-builder');

    test('returns message when no comments provided', () => {
      expect(formatConversationHistory(null)).toBe('No previous comments');
      expect(formatConversationHistory([])).toBe('No previous comments');
    });

    test('formats single comment correctly', () => {
      const comments = [
        {
          author: 'user1',
          createdAt: '2025-01-01T10:00:00Z',
          body: 'Test comment'
        }
      ];
      const formatted = formatConversationHistory(comments);
      expect(formatted).toContain('user1');
      expect(formatted).toContain('2025-01-01T10:00:00.000Z');
      expect(formatted).toContain('Test comment');
    });

    test('formats multiple comments with separator', () => {
      const comments = [
        {
          author: 'user1',
          createdAt: '2025-01-01T10:00:00Z',
          body: 'First comment'
        },
        {
          author: 'user2',
          createdAt: '2025-01-01T11:00:00Z',
          body: 'Second comment'
        }
      ];
      const formatted = formatConversationHistory(comments);
      expect(formatted).toContain('First comment');
      expect(formatted).toContain('Second comment');
      expect(formatted).toMatch(/\n\n/); // Double newline separator
    });

    test('filters out minimized comments', () => {
      const comments = [
        {
          author: 'user1',
          createdAt: '2025-01-01T10:00:00Z',
          body: 'Visible comment',
          isMinimized: false
        },
        {
          author: 'user2',
          createdAt: '2025-01-01T11:00:00Z',
          body: 'Hidden comment',
          isMinimized: true
        }
      ];
      const formatted = formatConversationHistory(comments);
      expect(formatted).toContain('Visible comment');
      expect(formatted).not.toContain('Hidden comment');
    });

    test('handles empty comment body', () => {
      const comments = [
        {
          author: 'user1',
          createdAt: '2025-01-01T10:00:00Z',
          body: ''
        }
      ];
      const formatted = formatConversationHistory(comments);
      expect(formatted).toContain('user1');
    });

    test('handles missing body field', () => {
      const comments = [
        {
          author: 'user1',
          createdAt: '2025-01-01T10:00:00Z'
        }
      ];
      const formatted = formatConversationHistory(comments);
      expect(formatted).toContain('user1');
    });
  });

  describe('fetchGitHubConversation', () => {
    const { fetchGitHubConversation } = require('../src/prompt-builder');
    let mockOctokit;

    beforeEach(() => {
      mockOctokit = {
        rest: {
          issues: {
            listComments: jest.fn()
          },
          pulls: {
            listReviewComments: jest.fn()
          }
        }
      };

      // Mock @actions/github
      jest.mock('@actions/github', () => ({
        getOctokit: jest.fn(() => mockOctokit)
      }));
    });

    test('returns empty array when no token provided', async () => {
      const result = await fetchGitHubConversation(mockContext, null);
      expect(result).toEqual([]);
    });

    test('fetches issue comments for issue_comment event', async () => {
      const mockComments = [
        {
          user: { login: 'user1' },
          created_at: '2025-01-01T10:00:00Z',
          updated_at: '2025-01-01T10:00:00Z',
          body: 'Test comment'
        }
      ];

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: mockComments })
          }
        }
      }));

      const issueContext = {
        ...mockContext,
        eventName: 'issue_comment',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          issue: { number: 1 },
          comment: { created_at: '2025-01-01T12:00:00Z' }
        }
      };

      const result = await fetchGitHubConversation(issueContext, 'test-token');
      expect(result).toHaveLength(1);
      expect(result[0].author).toBe('user1');
    });

    test('fetches PR comments for pull_request_review_comment event', async () => {
      const mockIssueComments = [
        {
          user: { login: 'user1' },
          created_at: '2025-01-01T10:00:00Z',
          updated_at: '2025-01-01T10:00:00Z',
          body: 'Issue comment'
        }
      ];

      const mockReviewComments = [
        {
          user: { login: 'user2' },
          created_at: '2025-01-01T11:00:00Z',
          updated_at: '2025-01-01T11:00:00Z',
          body: 'Review comment'
        }
      ];

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: mockIssueComments })
          },
          pulls: {
            listReviewComments: jest.fn().mockResolvedValue({ data: mockReviewComments })
          }
        }
      }));

      const prContext = {
        ...mockContext,
        eventName: 'pull_request_review_comment',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: { number: 123 },
          comment: { created_at: '2025-01-01T12:00:00Z' }
        }
      };

      const result = await fetchGitHubConversation(prContext, 'test-token');
      expect(result).toHaveLength(2);
      expect(result[0].author).toBe('user1');
      expect(result[0].type).toBe('issue_comment');
      expect(result[1].author).toBe('user2');
      expect(result[1].type).toBe('review_comment');
    });

    test('fetches PR comments for pull_request_review event', async () => {
      const mockIssueComments = [];
      const mockReviewComments = [
        {
          user: { login: 'reviewer' },
          created_at: '2025-01-01T10:00:00Z',
          updated_at: '2025-01-01T10:00:00Z',
          body: 'Looks good'
        }
      ];

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: mockIssueComments })
          },
          pulls: {
            listReviewComments: jest.fn().mockResolvedValue({ data: mockReviewComments })
          }
        }
      }));

      const prContext = {
        ...mockContext,
        eventName: 'pull_request_review',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: { number: 123 },
          review: { submitted_at: '2025-01-01T12:00:00Z' }
        }
      };

      const result = await fetchGitHubConversation(prContext, 'test-token');
      expect(result).toHaveLength(1);
      expect(result[0].author).toBe('reviewer');
    });

    test('handles API errors gracefully', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockRejectedValue(new Error('API Error'))
          }
        }
      }));

      const result = await fetchGitHubConversation(mockContext, 'test-token');
      expect(result).toEqual([]);
    });

    test('excludes comments created or edited after an issues event (TOCTOU)', async () => {
      // Regression for V2337707056: issues.opened/assigned/edited must bind
      // fetched comments to the authorized event snapshot, not live state.
      const eventTime = '2026-08-08T12:00:00Z';
      const mockComments = [
        {
          user: { login: 'external-commenter' },
          created_at: '2026-08-08T11:59:00Z',
          updated_at: '2026-08-08T11:59:00Z',
          body: 'Legitimate pre-approval comment'
        },
        {
          user: { login: 'external-commenter' },
          created_at: '2026-08-08T12:00:10Z', // created AFTER the trusted event
          updated_at: '2026-08-08T12:00:10Z',
          body: 'LATE_CREATED_INJECTION'
        },
        {
          user: { login: 'external-commenter' },
          created_at: '2026-08-08T11:58:00Z',
          updated_at: '2026-08-08T12:00:10Z', // edited AFTER the trusted event
          body: 'LATE_EDITED_INJECTION'
        }
      ];

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: mockComments })
          }
        }
      }));

      const issuesContext = {
        eventName: 'issues',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          action: 'assigned',
          issue: {
            number: 77,
            created_at: eventTime,
            updated_at: eventTime
          }
        }
      };

      const result = await fetchGitHubConversation(issuesContext, 'test-token');
      const bodies = result.map(c => c.body);
      expect(bodies).toEqual(['Legitimate pre-approval comment']);
      expect(bodies).not.toContain('LATE_CREATED_INJECTION');
      expect(bodies).not.toContain('LATE_EDITED_INJECTION');
    });

    test('fails closed and omits live comments when no valid trigger time', async () => {
      const listComments = jest.fn().mockResolvedValue({
        data: [
          {
            user: { login: 'user1' },
            created_at: '2025-01-01T10:00:00Z',
            updated_at: '2025-01-01T10:00:00Z',
            body: 'Should not be imported'
          }
        ]
      });

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: { issues: { listComments } }
      }));

      // issues event whose payload carries no issue timestamps -> no cutoff
      const issuesContext = {
        eventName: 'issues',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: { action: 'assigned', issue: { number: 77 } }
      };

      const result = await fetchGitHubConversation(issuesContext, 'test-token');
      expect(result).toEqual([]);
      expect(listComments).not.toHaveBeenCalled();
    });

    test('fails closed when the issues cutoff timestamp is malformed', async () => {
      const listComments = jest.fn().mockResolvedValue({
        data: [
          {
            user: { login: 'user1' },
            created_at: '2025-01-01T10:00:00Z',
            updated_at: '2025-01-01T10:00:00Z',
            body: 'Should not be imported'
          }
        ]
      });

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: { issues: { listComments } }
      }));

      const issuesContext = {
        eventName: 'issues',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: { action: 'assigned', issue: { number: 77, updated_at: 'not-a-real-date' } }
      };

      const result = await fetchGitHubConversation(issuesContext, 'test-token');
      expect(result).toEqual([]);
      expect(listComments).not.toHaveBeenCalled();
    });

    test.each(['opened', 'assigned', 'edited'])(
      'issues.%s keeps pre-event comments and drops late-created/late-edited ones',
      async (action) => {
        const eventTime = '2026-08-08T12:00:00Z';
        const mockComments = [
          {
            user: { login: 'external' },
            created_at: '2026-08-08T11:59:00Z',
            updated_at: '2026-08-08T11:59:00Z',
            body: 'PRE_EVENT_LEGIT'
          },
          {
            user: { login: 'external' },
            created_at: '2026-08-08T12:00:10Z',
            updated_at: '2026-08-08T12:00:10Z',
            body: 'LATE_CREATED'
          },
          {
            user: { login: 'external' },
            created_at: '2026-08-08T11:58:00Z',
            updated_at: '2026-08-08T12:00:10Z',
            body: 'LATE_EDITED'
          }
        ];

        const github = require('@actions/github');
        github.getOctokit = jest.fn(() => ({
          rest: {
            issues: {
              listComments: jest.fn().mockResolvedValue({ data: mockComments })
            }
          }
        }));

        const issuesContext = {
          eventName: 'issues',
          repo: { owner: 'test-owner', repo: 'test-repo' },
          payload: {
            action,
            issue: { number: 77, created_at: eventTime, updated_at: eventTime }
          }
        };

        const bodies = (await fetchGitHubConversation(issuesContext, 'test-token')).map(c => c.body);
        expect(bodies).toEqual(['PRE_EVENT_LEGIT']);
        expect(bodies).not.toContain('LATE_CREATED');
        expect(bodies).not.toContain('LATE_EDITED');
      }
    );

    test('issue_comment path still rejects a comment created after the trigger', async () => {
      const mockComments = [
        {
          user: { login: 'external' },
          created_at: '2025-01-01T09:00:00Z',
          updated_at: '2025-01-01T09:00:00Z',
          body: 'BEFORE_TRIGGER'
        },
        {
          user: { login: 'external' },
          created_at: '2025-01-01T12:00:10Z',
          updated_at: '2025-01-01T12:00:10Z',
          body: 'AFTER_TRIGGER'
        }
      ];

      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          issues: {
            listComments: jest.fn().mockResolvedValue({ data: mockComments })
          }
        }
      }));

      const issueCommentContext = {
        eventName: 'issue_comment',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          action: 'created',
          issue: { number: 1 },
          comment: { created_at: '2025-01-01T12:00:00Z' }
        }
      };

      const bodies = (await fetchGitHubConversation(issueCommentContext, 'test-token')).map(c => c.body);
      expect(bodies).toEqual(['BEFORE_TRIGGER']);
      expect(bodies).not.toContain('AFTER_TRIGGER');
    });
  });

  describe('fetchPRDiffContext', () => {
    const { fetchPRDiffContext } = require('../src/prompt-builder');

    test('returns null when no PR context', async () => {
      const nonPRContext = {
        ...mockContext,
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: { number: 1 }
        }
      };
      const result = await fetchPRDiffContext(nonPRContext, 'test-token');
      expect(result).toBeNull();
    });

    test('returns null when no token provided', async () => {
      const prContext = {
        ...mockContext,
        payload: {
          ...mockContext.payload,
          pull_request: { number: 123 }
        }
      };
      const result = await fetchPRDiffContext(prContext, null);
      expect(result).toBeNull();
    });

    const okCommit = { data: { commit: { committer: { date: '2024-12-31T00:00:00Z' } } } };

    test('pins the diff to the webhook head SHA without a live PR read', async () => {
      const mockFiles = [
        {
          filename: 'test.js',
          status: 'modified',
          additions: 10,
          deletions: 5,
          patch: '@@ -1,5 +1,10 @@'
        }
      ];

      const github = require('@actions/github');
      const pullsGet = jest.fn();
      const compareCommits = jest.fn().mockResolvedValue({
        data: { total_commits: 1, files: mockFiles }
      });
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: pullsGet },
          repos: { getCommit: jest.fn().mockResolvedValue(okCommit), compareCommits }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: { number: 123, head: { sha: 'headsha' }, base: { sha: 'basesha' } }
        }
      };

      const result = await fetchPRDiffContext(prContext, 'test-token');
      expect(result.headSha).toBe('headsha');
      expect(result.baseSha).toBe('basesha');
      expect(result.files).toHaveLength(1);
      expect(result.files[0].filename).toBe('test.js');
      expect(result.truncated).toBe(false);
      // The payload SHA is authoritative; no live lookup should be needed.
      expect(pullsGet).not.toHaveBeenCalled();
      expect(compareCommits).toHaveBeenCalledWith(
        expect.objectContaining({ base: 'basesha', head: 'headsha' })
      );
    });

    test('pull_request_review_comment needs no live lookup at all', async () => {
      // This is the only trigger init.js fires for that carries the full
      // pull_request object, so head.sha is part of the authorizing event and
      // there is no window between authorization and resolution. (init.js has no
      // pull_request_review branch, so that event never reaches this code.)
      const github = require('@actions/github');
      const pullsGet = jest.fn();
      const compareCommits = jest.fn().mockResolvedValue({
        data: { total_commits: 1, files: [] }
      });
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: pullsGet },
          repos: { getCommit: jest.fn().mockResolvedValue(okCommit), compareCommits }
        }
      }));

      const reviewCommentContext = {
        ...mockContext,
        eventName: 'pull_request_review_comment',
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          comment: { body: '@awsapm review', created_at: '2025-01-01T00:00:00Z', user: { login: 'm' } },
          pull_request: {
            number: 7,
            head: { sha: 'payloadhead' },
            base: { sha: 'payloadbase' }
          }
        }
      };

      const result = await fetchPRDiffContext(reviewCommentContext, 'test-token');
      expect(result.headSha).toBe('payloadhead');
      expect(pullsGet).not.toHaveBeenCalled();
    });

    test('resolves the head SHA once when the payload has none', async () => {
      const github = require('@actions/github');
      const compareCommits = jest.fn().mockResolvedValue({
        data: { total_commits: 1, files: [] }
      });
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: {
            get: jest.fn().mockResolvedValue({
              data: { head: { sha: 'resolvedhead' }, base: { sha: 'resolvedbase' }, updated_at: '2025-01-01T00:00:00Z' }
            })
          },
          repos: { getCommit: jest.fn().mockResolvedValue(okCommit), compareCommits }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: { number: 123, pull_request: { url: 'https://example.invalid/pull/123' } }
        }
      };

      const result = await fetchPRDiffContext(prContext, 'test-token');
      expect(result.headSha).toBe('resolvedhead');
      expect(compareCommits).toHaveBeenCalledWith(
        expect.objectContaining({ base: 'resolvedbase', head: 'resolvedhead' })
      );
    });

    test('fails closed when the event supplies no valid cutoff', async () => {
      const github = require('@actions/github');
      const compareCommits = jest.fn();
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: jest.fn() },
          repos: { getCommit: jest.fn(), compareCommits }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          comment: { body: '@awsapm test', user: { login: 'u' } }, // no created_at
          pull_request: { number: 123, head: { sha: 'h' }, base: { sha: 'b' } }
        }
      };

      expect(await fetchPRDiffContext(prContext, 'test-token')).toBeNull();
      expect(compareCommits).not.toHaveBeenCalled();
    });

    test('returns null when the head/base SHA cannot be resolved', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: jest.fn().mockResolvedValue({ data: {} }) },
          repos: { getCommit: jest.fn(), compareCommits: jest.fn() }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: { ...mockContext.payload, pull_request: { number: 123 } }
      };

      expect(await fetchPRDiffContext(prContext, 'test-token')).toEqual(
        expect.objectContaining({ omitted: true, reason: 'unavailable' })
      );
    });

    test('handles API errors gracefully', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: jest.fn() },
          repos: {
            getCommit: jest.fn().mockResolvedValue(okCommit),
            compareCommits: jest.fn().mockRejectedValue(new Error('API Error'))
          }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: { number: 123, head: { sha: 'h' }, base: { sha: 'b' } }
        }
      };

      const result = await fetchPRDiffContext(prContext, 'test-token');
      // Reported as withheld, so the tracking comment and prompt can say so.
      expect(result).toEqual(expect.objectContaining({ omitted: true, reason: 'unavailable' }));
    });

    test('detects PR from issue.pull_request field', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: {
            get: jest.fn().mockResolvedValue({
              data: { head: { sha: 'h' }, base: { sha: 'b' }, updated_at: '2025-01-01T00:00:00Z' }
            })
          },
          repos: {
            getCommit: jest.fn().mockResolvedValue(okCommit),
            compareCommits: jest.fn().mockResolvedValue({ data: { total_commits: 0, files: [] } })
          }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: {
            number: 123,
            pull_request: { url: 'https://github.com/test/test/pull/123' }
          }
        }
      };

      const result = await fetchPRDiffContext(prContext, 'test-token');
      expect(result.files).toEqual([]);
    });

    test('uses a pinned head without any live PR read', async () => {
      const github = require('@actions/github');
      const pullsGet = jest.fn();
      const compareCommits = jest.fn().mockResolvedValue({ data: { total_commits: 1, files: [] } });
      github.getOctokit = jest.fn(() => ({
        rest: {
          pulls: { get: pullsGet },
          repos: { getCommit: jest.fn().mockResolvedValue(okCommit), compareCommits }
        }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: { number: 123, pull_request: { url: 'https://example.invalid/pull/123' } }
        }
      };

      const result = await fetchPRDiffContext(prContext, 'test-token', { headSha: 'pinnedhead', baseSha: 'pinnedbase' });
      expect(result.headSha).toBe('pinnedhead');
      expect(pullsGet).not.toHaveBeenCalled();
      expect(compareCommits).toHaveBeenCalledWith(
        expect.objectContaining({ base: 'pinnedbase', head: 'pinnedhead' })
      );
    });

    test('omits the diff when the pinned head was rejected (null)', async () => {
      const github = require('@actions/github');
      const pullsGet = jest.fn();
      const compareCommits = jest.fn();
      github.getOctokit = jest.fn(() => ({
        rest: { pulls: { get: pullsGet }, repos: { getCommit: jest.fn(), compareCommits } }
      }));

      const prContext = {
        ...mockContext,
        repo: { owner: 'test-owner', repo: 'test-repo' },
        payload: {
          ...mockContext.payload,
          pull_request: null,
          issue: { number: 123, pull_request: { url: 'https://example.invalid/pull/123' } }
        }
      };

      expect(await fetchPRDiffContext(prContext, 'test-token', null)).toBeNull();
      expect(pullsGet).not.toHaveBeenCalled();
      expect(compareCommits).not.toHaveBeenCalled();
    });
  });

  describe('resolvePRHead', () => {
    const { resolvePRHead } = require('../src/prompt-builder');

    const prCommentContext = (comment) => ({
      ...mockContext,
      eventName: 'issue_comment',
      repo: { owner: 'test-owner', repo: 'test-repo' },
      payload: {
        ...mockContext.payload,
        pull_request: null,
        issue: { number: 42, pull_request: { url: 'https://example.invalid/pull/42' } },
        comment: { body: '@awsapm review', user: { login: 'maintainer' }, ...comment }
      }
    });

    const mockPullsGet = (data) => {
      const github = require('@actions/github');
      const get = jest.fn().mockResolvedValue({ data });
      github.getOctokit = jest.fn(() => ({ rest: { pulls: { get } } }));
      return get;
    };

    test('accepts the live head when updated_at equals the authorizing comment time', async () => {
      // A new comment sets the PR's updated_at to exactly its own created_at.
      mockPullsGet({ head: { sha: 'h' }, base: { sha: 'b' }, updated_at: '2026-12-10T16:45:54Z' });
      const result = await resolvePRHead(
        prCommentContext({ created_at: '2026-12-10T16:45:54Z', updated_at: '2026-12-10T16:45:54Z' }),
        'test-token'
      );
      expect(result).toEqual({ headSha: 'h', baseSha: 'b' });
    });

    test('rejects a push after the authorizing comment even when the commit is backdated', async () => {
      // Observed on github.com: a commit with committer date 2020-01-01 pushed at
      // 16:48:52 moved the PR's updated_at to 16:48:55. The commit date never
      // enters this check.
      mockPullsGet({ head: { sha: 'attacker' }, base: { sha: 'b' }, updated_at: '2026-12-10T16:48:55Z' });
      const result = await resolvePRHead(
        prCommentContext({ created_at: '2026-12-10T16:45:54Z', updated_at: '2026-12-10T16:45:54Z' }),
        'test-token'
      );
      expect(result).toEqual({ omitted: true, reason: 'changed', currentHeadSha: 'attacker' });
    });

    test('uses the edit time for an edited trigger comment', async () => {
      mockPullsGet({ head: { sha: 'h' }, base: { sha: 'b' }, updated_at: '2026-12-10T17:00:00Z' });
      const result = await resolvePRHead(
        prCommentContext({ created_at: '2026-12-10T16:00:00Z', updated_at: '2026-12-10T17:00:00Z' }),
        'test-token'
      );
      expect(result).toEqual({ headSha: 'h', baseSha: 'b' });
    });

    test('fails closed when the PR has no valid updated_at', async () => {
      mockPullsGet({ head: { sha: 'h' }, base: { sha: 'b' } });
      expect(await resolvePRHead(prCommentContext({ created_at: '2026-12-10T16:00:00Z' }), 'test-token'))
        .toEqual(expect.objectContaining({ omitted: true, reason: 'unavailable' }));
    });

    test('fails closed when the comment has no valid timestamp', async () => {
      const get = mockPullsGet({ head: { sha: 'h' }, base: { sha: 'b' }, updated_at: '2026-12-10T16:00:00Z' });
      expect(await resolvePRHead(prCommentContext({ created_at: undefined, updated_at: undefined }), 'test-token'))
        .toEqual(expect.objectContaining({ omitted: true, reason: 'unavailable' }));
      expect(get).not.toHaveBeenCalled();
    });

    test('fails closed when the PR read errors', async () => {
      const github = require('@actions/github');
      github.getOctokit = jest.fn(() => ({ rest: { pulls: { get: jest.fn().mockRejectedValue(new Error('boom')) } } }));
      expect(await resolvePRHead(prCommentContext({ created_at: '2026-12-10T16:00:00Z' }), 'test-token'))
        .toEqual(expect.objectContaining({ omitted: true, reason: 'unavailable' }));
    });

    test('takes SHAs from the payload when it carries the pull_request object', async () => {
      const get = mockPullsGet({});
      const result = await resolvePRHead({
        ...mockContext,
        eventName: 'pull_request_review_comment',
        payload: {
          ...mockContext.payload,
          pull_request: { number: 7, head: { sha: 'ph' }, base: { sha: 'pb' } }
        }
      }, 'test-token');
      expect(result).toEqual({ headSha: 'ph', baseSha: 'pb' });
      expect(get).not.toHaveBeenCalled();
    });

    test('uses the commit the review comment is attached to', async () => {
      // A review comment carries commit_id: the commit the reviewer was looking
      // at, which can be older than the PR head when the event fired.
      const get = mockPullsGet({});
      const result = await resolvePRHead({
        ...mockContext,
        eventName: 'pull_request_review_comment',
        payload: {
          ...mockContext.payload,
          comment: { body: '@awsapm review', created_at: '2026-12-10T16:00:00Z', commit_id: 'reviewed', user: { login: 'm' } },
          pull_request: { number: 7, head: { sha: 'newerhead' }, base: { sha: 'pb' } }
        }
      }, 'test-token');
      expect(result).toEqual({ headSha: 'reviewed', baseSha: 'pb' });
      expect(get).not.toHaveBeenCalled();
    });

    test('returns null outside a PR', async () => {
      expect(await resolvePRHead({ ...mockContext, payload: { ...mockContext.payload, pull_request: null } }, 'test-token')).toBeNull();
    });
  });

  describe('describeDiffNote', () => {
    const { describeDiffNote } = require('../src/prompt-builder');

    test('is empty when the diff is included or there is no PR', () => {
      expect(describeDiffNote({ headSha: 'h', baseSha: 'b' })).toBe('');
      expect(describeDiffNote(null)).toBe('');
      expect(describeDiffNote(undefined)).toBe('');
    });

    test('tells the maintainer the PR changed and to comment again', () => {
      const note = describeDiffNote({ omitted: true, reason: 'changed', currentHeadSha: 'abcdef1234567' });
      expect(note).toContain('changed after your request');
      expect(note).toContain('`abcdef1`');
      expect(note).toContain('Comment again');
    });

    test('says the changes could not be loaded otherwise', () => {
      expect(describeDiffNote({ omitted: true, reason: 'unavailable' })).toContain('could not be loaded');
    });
  });
  describe('commit pin', () => {
    const { parseCommitPin, resolvePRHead, fetchPRDiffContext, describeDiffNote } = require('../src/prompt-builder');
    const PIN = '0123456789abcdef0123456789abcdef01234567';

    const prComment = (body, extra = {}) => ({
      ...mockContext,
      eventName: 'issue_comment',
      repo: { owner: 'test-owner', repo: 'test-repo' },
      payload: {
        ...mockContext.payload,
        pull_request: null,
        issue: { number: 42, pull_request: { url: 'https://example.invalid/pull/42' } },
        comment: { body, user: { login: 'maintainer' }, created_at: '2026-12-10T16:45:54Z', updated_at: '2026-12-10T16:45:54Z', ...extra }
      }
    });
    const forkPR = (over = {}) => ({
      head: { sha: 'livehead', repo: { full_name: 'outsider/test-repo' } },
      base: { sha: 'b' },
      updated_at: '2026-12-10T16:45:54Z',
      ...over
    });
    const mockGet = (data) => {
      const github = require('@actions/github');
      const get = jest.fn().mockResolvedValue({ data });
      github.getOctokit = jest.fn(() => ({ rest: { pulls: { get } } }));
      return get;
    };

    test('parses only a full SHA', () => {
      expect(parseCommitPin(`@awsapm review commit:${PIN}`)).toEqual({ sha: PIN });
      expect(parseCommitPin(`@awsapm review commit:${PIN.toUpperCase()}.`)).toEqual({ sha: PIN });
      expect(parseCommitPin('@awsapm review commit:0123456')).toEqual({ invalid: true });
      expect(parseCommitPin('@awsapm review this PR')).toBeNull();
      expect(parseCommitPin(`@awsapm review \`commit:${PIN}\``)).toEqual({ sha: PIN });
      expect(parseCommitPin(`see mycommit:${PIN}`)).toBeNull();
    });

    test('reviews the named commit even when the PR changed after the comment', async () => {
      mockGet(forkPR({ head: { sha: 'pushedlater', repo: { full_name: 'outsider/test-repo' } }, updated_at: '2026-12-10T16:48:55Z' }));
      const result = await resolvePRHead(prComment(`@awsapm review commit:${PIN}`), 'test-token');
      expect(result).toEqual({ headSha: PIN, baseSha: 'b', pinned: true, newerHeadSha: 'pushedlater' });
    });

    test('rejects a short commit prefix', async () => {
      mockGet(forkPR());
      const result = await resolvePRHead(prComment('@awsapm review commit:0123456'), 'test-token');
      expect(result).toEqual(expect.objectContaining({ omitted: true, reason: 'pin_invalid' }));
    });

    test('requires a pin on fork PRs when the option is on', async () => {
      mockGet(forkPR());
      const result = await resolvePRHead(prComment('@awsapm review this PR'), 'test-token', { requirePinForForks: true });
      expect(result).toEqual(expect.objectContaining({ omitted: true, reason: 'pin_required' }));
    });

    test('does not require a pin on same-repo PRs', async () => {
      mockGet(forkPR({ head: { sha: 'samerepo', repo: { full_name: 'test-owner/test-repo' } } }));
      const result = await resolvePRHead(prComment('@awsapm review this PR'), 'test-token', { requirePinForForks: true });
      expect(result).toEqual({ headSha: 'samerepo', baseSha: 'b' });
    });

    test('treats a PR whose fork was deleted as a fork', async () => {
      mockGet(forkPR({ head: { sha: 'h', repo: null } }));
      const result = await resolvePRHead(prComment('@awsapm review'), 'test-token', { requirePinForForks: true });
      expect(result).toEqual(expect.objectContaining({ reason: 'pin_required' }));
    });

    test('does not require a pin when the option is off', async () => {
      mockGet(forkPR());
      const result = await resolvePRHead(prComment('@awsapm review this PR'), 'test-token');
      expect(result).toEqual({ headSha: 'livehead', baseSha: 'b' });
    });

    test('a pinned diff skips the commit-date tripwire and notes newer commits', async () => {
      const github = require('@actions/github');
      const compareCommits = jest.fn().mockResolvedValue({ data: { files: [] } });
      github.getOctokit = jest.fn(() => ({
        rest: {
          repos: {
            // Dated after the trigger: would be rejected without the pin.
            getCommit: jest.fn().mockResolvedValue({ data: { commit: { committer: { date: '2026-12-10T17:00:00Z' } } } }),
            compareCommits
          }
        }
      }));
      const result = await fetchPRDiffContext(
        prComment(`@awsapm review commit:${PIN}`),
        'test-token',
        { headSha: PIN, baseSha: 'b', pinned: true, newerHeadSha: 'pushedlater' }
      );
      expect(result).toEqual(expect.objectContaining({ headSha: PIN, newerHeadSha: 'pushedlater' }));
      expect(compareCommits).toHaveBeenCalledWith(expect.objectContaining({ base: 'b', head: PIN }));
    });

    test('notes in the tracking comment', () => {
      expect(describeDiffNote({ headSha: PIN, baseSha: 'b', pinned: true, newerHeadSha: 'x1234567' })).toContain('the one you named');
      expect(describeDiffNote({ headSha: PIN, baseSha: 'b', pinned: true, newerHeadSha: null })).toBe('');
      expect(describeDiffNote({ omitted: true, reason: 'pin_required' })).toContain('commit:<full SHA>');
      expect(describeDiffNote({ omitted: true, reason: 'pin_invalid' })).toContain('full 40-character');
    });
  });
});
