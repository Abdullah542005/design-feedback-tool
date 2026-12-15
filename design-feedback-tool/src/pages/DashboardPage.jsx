import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  LogOut,
  Mail,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import './DashboardPage.css';

const UPLOAD_STEPS = [
  {
    step: 'Step 1 of 3',
    text: 'Beaming your mockup to the cloud...',
    targetPercent: 32,
  },
  {
    step: 'Step 2 of 3',
    text: 'Scanning layout with AI to spot buttons, cards & inputs...',
    targetPercent: 74,
  },
  {
    step: 'Step 3 of 3',
    text: 'Minting private Team & Client review links...',
    targetPercent: 92,
  },
];

export function DashboardPage() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState(null);
  const [signingIn, setSigningIn] = useState(false);

  const [designs, setDesigns] = useState([]);
  const [members, setMembers] = useState([]);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [memberFeedback, setMemberFeedback] = useState(null);

  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [uploadStepIdx, setUploadStepIdx] = useState(0);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadDone, setUploadDone] = useState(false);

  const [copiedKey, setCopiedKey] = useState(null);

  const loadDashboardData = async () => {
    setDataLoading(true);
    try {
      const [designsRes, teamRes] = await Promise.all([
        api.listDesigns(),
        api.listTeamMembers().catch(() => ({ members: [] })),
      ]);
      setDesigns(designsRes.designs || []);
      setMembers(teamRes.members || []);
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    api
      .getMe()
      .then(async (res) => {
        setUser(res.user);
        await loadDashboardData();
      })
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  // Advance step-wise progress smoothly while upload + AI detection runs
  useEffect(() => {
    if (!uploading) return;

    setUploadStepIdx(0);
    setUploadPercent(12);
    setUploadDone(false);

    const step1Timer = setTimeout(() => setUploadStepIdx(1), 1300);
    const step2Timer = setTimeout(() => setUploadStepIdx(2), 3800);

    const tickInterval = setInterval(() => {
      setUploadPercent((prev) => {
        const cap =
          prev < 32
            ? UPLOAD_STEPS[0].targetPercent
            : prev < 74
            ? UPLOAD_STEPS[1].targetPercent
            : UPLOAD_STEPS[2].targetPercent;
        if (prev >= cap) return prev;
        return Math.min(cap, prev + 3);
      });
    }, 260);

    return () => {
      clearTimeout(step1Timer);
      clearTimeout(step2Timer);
      clearInterval(tickInterval);
    };
  }, [uploading]);

  const handleLeadLogin = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await api.dashboardLogin(email, password);
      setUser(res.user);
      await loadDashboardData();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setSigningIn(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !title.trim()) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('image', file);
      const { design } = await api.uploadDesign(fd);

      setUploadPercent(100);
      setUploadDone(true);
      await new Promise((r) => setTimeout(r, 450));

      setDesigns((prev) => [design, ...prev]);
      setTitle('');
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
      setUploadDone(false);
      setUploadPercent(0);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMemberEmail.trim()) return;
    setAddingMember(true);
    setMemberFeedback(null);
    try {
      const res = await api.addTeamMember(newMemberEmail.trim());
      setNewMemberEmail('');
      setMemberFeedback(res.message || 'Credentials emailed to team member.');
      const teamRes = await api.listTeamMembers();
      setMembers(teamRes.members || []);
    } catch (err) {
      alert(err.message);
    } finally {
      setAddingMember(false);
    }
  };

  const copyShareLink = (token, key) => {
    if (!token) return;
    const url = `${window.location.origin}/review/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (authLoading) {
    return (
      <div className="dashboard-shell">
        <header className="dashboard-header">
          <div className="skeleton" style={{ width: 160, height: 20 }} />
          <div className="skeleton" style={{ width: 90, height: 28 }} />
        </header>
        <main className="dashboard-main">
          <div className="dashboard-top-grid">
            <div className="skeleton" style={{ height: 180 }} />
            <div className="skeleton" style={{ height: 180 }} />
          </div>
          <div className="designs-grid">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton" style={{ height: 240 }} />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div>
            <span className="auth-kicker">clockwrk</span>
            <h1 className="auth-title">Team Lead Dashboard</h1>
            <p className="auth-subtitle">
              Sign in with your Lead email and password to upload designs and invite team reviewers.
            </p>
          </div>

          {authError && <div className="auth-error">{authError}</div>}

          <form onSubmit={handleLeadLogin} className="auth-form">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Lead email"
              className="figma-input"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="figma-input"
            />
            <button
              type="submit"
              disabled={signingIn}
              className="btn-figma-primary"
            >
              {signingIn ? 'Signing In...' : 'Sign In as Lead'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeUploadStep = UPLOAD_STEPS[uploadStepIdx] || UPLOAD_STEPS[0];

  return (
    <div className="dashboard-shell">
      <header className="dashboard-header">
        <div className="dashboard-brand-row">
          <span className="dashboard-brand">clockwrk</span>
          <span className="user-pill">
            {user.email} • {user.role}
          </span>
        </div>
        <button
          type="button"
          onClick={async () => {
            await api.logout();
            setUser(null);
          }}
          className="btn-signout"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-top-grid">
          <form onSubmit={handleUpload} className="panel-card">
            <div className="panel-card-header">
              <ImagePlus size={17} color="#0d99ff" />
              <h2 className="panel-card-title">Upload New Design</h2>
            </div>

            <input
              type="text"
              required
              disabled={uploading}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Design title (e.g. Checkout Flow v3)"
              className="figma-input"
            />

            <input
              ref={fileInputRef}
              type="file"
              required
              disabled={uploading}
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="file-picker-input"
            />

            {uploading ? (
              <div className="upload-progress-box" aria-live="polite">
                <div className="upload-progress-top">
                  <span className="upload-step-pill">
                    {uploadDone ? (
                      <Sparkles size={13} color="#4ce0a0" />
                    ) : (
                      <span className="upload-pulse-dot" />
                    )}
                    <span>{uploadDone ? 'Done' : activeUploadStep.step}</span>
                  </span>
                  <span className="upload-percent-text">{uploadPercent}%</span>
                </div>

                <div className="upload-track">
                  <div
                    className="upload-fill"
                    style={{ width: `${uploadPercent}%` }}
                  />
                </div>

                <p className="upload-status-copy">
                  {uploadDone
                    ? 'All set! Your review workspace is live.'
                    : activeUploadStep.text}
                </p>
              </div>
            ) : (
              <button
                type="submit"
                disabled={!file || !title.trim()}
                className="btn-figma-primary"
              >
                Upload & Generate Share Links
              </button>
            )}
          </form>

          <div className="panel-card">
            <div className="panel-card-header">
              <Mail size={17} color="#0d99ff" />
              <h2 className="panel-card-title">Invite Team Reviewers</h2>
            </div>

            <form onSubmit={handleAddMember} className="allowlist-form">
              <input
                type="email"
                required
                value={newMemberEmail}
                onChange={(e) => setNewMemberEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="figma-input"
              />
              <button
                type="submit"
                disabled={addingMember}
                className="btn-allow-member"
              >
                {addingMember ? 'Sending...' : 'Send Access'}
              </button>
            </form>

            {memberFeedback && (
              <div className="allowlist-feedback">{memberFeedback}</div>
            )}

            <div className="member-list">
              {members.map((m) => (
                <div key={m._id} className="member-row">
                  <span>{m.email}</span>
                  {m.role === 'lead' ? (
                    <span className="member-role-badge">Lead</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.removeTeamMember(m._id);
                        setMembers((prev) =>
                          prev.filter((item) => item._id !== m._id)
                        );
                      }}
                      className="btn-remove-member"
                      title="Revoke team link access"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <section>
          <h2 className="designs-section-title">Designs ({designs.length})</h2>

          {dataLoading ? (
            <div className="designs-grid">
              {[1, 2, 3].map((n) => (
                <div key={n} className="skeleton" style={{ height: 240 }} />
              ))}
            </div>
          ) : designs.length === 0 ? (
            <div className="designs-empty">
              No designs uploaded yet. Upload a mockup above to generate team and client review links.
            </div>
          ) : (
            <div className="designs-grid">
              {designs.map((d) => (
                <div key={d._id} className="design-card">
                  <div className="design-thumb-wrap">
                    <img
                      src={d.imageUrl}
                      alt={d.title}
                      className="design-thumb-img"
                    />
                    <span
                      className={`design-card-status ${
                        d.status === 'approved' ? 'is-approved' : 'is-review'
                      }`}
                    >
                      {d.status === 'approved' ? 'Approved' : 'In Review'}
                    </span>
                  </div>

                  <div className="design-card-body">
                    <div>
                      <div className="design-card-top">
                        <h3 className="design-card-title">{d.title}</h3>
                        <Link
                          to={`/review/${d.teamToken}`}
                          className="design-open-link"
                          title="Open Team Review Workspace"
                        >
                          <ExternalLink size={15} />
                        </Link>
                      </div>
                      <p className="design-card-stats">
                        {d.openPinCount ?? 0} open • {d.resolvedPinCount ?? 0}{' '}
                        resolved • {d.elements?.length ?? 0} AI elements
                      </p>
                    </div>

                    <div className="share-btn-row">
                      <button
                        type="button"
                        onClick={() => copyShareLink(d.teamToken, `${d._id}-team`)}
                        className="btn-share-team"
                      >
                        {copiedKey === `${d._id}-team` ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Team Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyShareLink(d.clientToken, `${d._id}-client`)
                        }
                        className="btn-share-client"
                      >
                        {copiedKey === `${d._id}-client` ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>Client Link</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}