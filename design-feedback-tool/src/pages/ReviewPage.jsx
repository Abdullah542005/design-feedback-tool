import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Eye, EyeOff, Tag, X } from 'lucide-react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { DesignCanvas } from '../components/DesignCanvas';
import { ReviewSidebar } from '../components/ReviewSidebar';
import './ReviewPage.css';

export function ReviewPage() {
  const { token = '' } = useParams();

  const [clientName, setClientName] = useState(
    () => localStorage.getItem('clockwrk_actor_name') || ''
  );
  const [nameInput, setNameInput] = useState(clientName);

  const [requiresAuth, setRequiresAuth] = useState(false);
  const [teamUser, setTeamUser] = useState(null);
  const [teamEmail, setTeamEmail] = useState('');
  const [teamPassword, setTeamPassword] = useState('');
  const [teamLoginError, setTeamLoginError] = useState(null);
  const [teamLoggingIn, setTeamLoggingIn] = useState(false);

  const [role, setRole] = useState('client');
  const [design, setDesign] = useState(null);
  const [pins, setPins] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [hidePins, setHidePins] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [draftPin, setDraftPin] = useState(null);
  const [draftComment, setDraftComment] = useState('');
  const [submittingPin, setSubmittingPin] = useState(false);

  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [approving, setApproving] = useState(false);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReviewSession(token);
      setRole(data.role);
      setRequiresAuth(Boolean(data.requiresAuth));
      setTeamUser(data.user || null);
      setDesign(data.design);
      setPins(data.pins || []);
      setHistory(data.history || []);
      if (data.pins?.length > 0) {
        setSelectedPinId((prev) => prev || data.pins[0]._id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!design?._id || requiresAuth) return;
    const socket = getSocket();
    socket.emit('design:join', { designId: design._id });

    const onPinCreated = ({ pin, historyEntry }) => {
      setPins((prev) =>
        prev.some((p) => p._id === pin._id) ? prev : [...prev, pin]
      );
      if (historyEntry) {
        setHistory((prev) =>
          prev.some((h) => h._id === historyEntry._id)
            ? prev
            : [...prev, historyEntry]
        );
      }
    };

    const onPinCommented = ({ pinId, comment, historyEntry }) => {
      setPins((prev) =>
        prev.map((p) =>
          p._id === pinId && !p.comments.some((c) => c._id === comment._id)
            ? { ...p, comments: [...p.comments, comment] }
            : p
        )
      );
      if (historyEntry) {
        setHistory((prev) =>
          prev.some((h) => h._id === historyEntry._id)
            ? prev
            : [...prev, historyEntry]
        );
      }
    };

    const onPinResolved = ({ pin, historyEntry }) => {
      setPins((prev) => prev.map((p) => (p._id === pin._id ? pin : p)));
      if (historyEntry) {
        setHistory((prev) =>
          prev.some((h) => h._id === historyEntry._id)
            ? prev
            : [...prev, historyEntry]
        );
      }
    };

    const onDesignApproved = ({ design: updated, historyEntry }) => {
      setDesign((prev) => (prev ? { ...prev, status: updated.status } : prev));
      if (historyEntry) {
        setHistory((prev) =>
          prev.some((h) => h._id === historyEntry._id)
            ? prev
            : [...prev, historyEntry]
        );
      }
    };

    socket.on('pin:created', onPinCreated);
    socket.on('pin:commented', onPinCommented);
    socket.on('pin:resolved', onPinResolved);
    socket.on('design:approved', onDesignApproved);

    return () => {
      socket.off('pin:created', onPinCreated);
      socket.off('pin:commented', onPinCommented);
      socket.off('pin:resolved', onPinResolved);
      socket.off('design:approved', onDesignApproved);
    };
  }, [design?._id, requiresAuth]);

  const activeActorName =
    role === 'team' ? teamUser?.name || teamUser?.email || '' : clientName;

  const handleTeamLogin = async (e) => {
    e.preventDefault();
    setTeamLoginError(null);
    setTeamLoggingIn(true);
    try {
      await api.reviewLogin(teamEmail, teamPassword);
      setTeamPassword('');
      await loadSession();
    } catch (err) {
      setTeamLoginError(err.message);
    } finally {
      setTeamLoggingIn(false);
    }
  };

  const handleSaveClientName = (e) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) return;
    localStorage.setItem('clockwrk_actor_name', cleaned);
    setClientName(cleaned);
  };

  const handleCreatePin = async (e) => {
    e.preventDefault();
    if (!draftPin || !draftComment.trim() || !activeActorName) return;
    setSubmittingPin(true);
    try {
      const { pin } = await api.createPin(token, {
        x: draftPin.x,
        y: draftPin.y,
        elementId: draftPin.element?.id || null,
        elementLabel: draftPin.element?.label || null,
        comment: draftComment.trim(),
        actorName: activeActorName,
      });
      setPins((prev) =>
        prev.some((p) => p._id === pin._id) ? prev : [...prev, pin]
      );
      setHidePins(false);
      setSelectedPinId(pin._id);
      setDraftPin(null);
      setDraftComment('');
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmittingPin(false);
    }
  };

  if (loading) {
    return (
      <div className="review-shell">
        <header className="review-topbar">
          <div className="skeleton" style={{ width: 180, height: 18 }} />
          <div className="skeleton" style={{ width: 120, height: 22 }} />
        </header>
        <div className="review-main-split">
          <div className="review-skeleton-canvas">
            <div className="skeleton review-skeleton-artboard" />
          </div>
          <aside className="review-skeleton-sidebar">
            <div className="skeleton" style={{ width: '65%', height: 18 }} />
            <div className="skeleton" style={{ width: '40%', height: 14 }} />
            <div className="skeleton" style={{ width: '100%', height: 34 }} />
            <div className="skeleton" style={{ width: '100%', height: 84 }} />
            <div className="skeleton" style={{ width: '100%', height: 84 }} />
            <div className="skeleton" style={{ width: '100%', height: 84 }} />
          </aside>
        </div>
      </div>
    );
  }

  if (error || !design) {
    return (
      <div className="review-error-screen">
        <div className="review-error-card">
          <p className="review-error-title">Invalid or Expired Link</p>
          <p className="review-error-text">{error || 'Design not found.'}</p>
        </div>
      </div>
    );
  }

  if (role === 'team' && requiresAuth) {
    return (
      <div className="modal-backdrop">
        <form onSubmit={handleTeamLogin} className="modal-card">
          <div>
            <span className="modal-kicker">Team Review Link</span>
            <h2 className="modal-title" style={{ marginTop: 4, fontSize: 16 }}>
              Sign in to review "{design.title}"
            </h2>
            <p className="modal-subtitle">
              Enter your invited team email and the unique password sent to your inbox.
            </p>
          </div>

          {teamLoginError && <div className="modal-error">{teamLoginError}</div>}

          <input
            type="email"
            autoFocus
            required
            value={teamEmail}
            onChange={(e) => setTeamEmail(e.target.value)}
            placeholder="teammate@company.com"
            className="modal-input"
          />

          <input
            type="password"
            required
            value={teamPassword}
            onChange={(e) => setTeamPassword(e.target.value)}
            placeholder="Unique password"
            className="modal-input"
          />

          <button
            type="submit"
            disabled={teamLoggingIn}
            className="btn-modal-primary"
          >
            {teamLoggingIn ? 'Signing In...' : 'Access Team Workspace'}
          </button>
        </form>
      </div>
    );
  }

  const selectedPin = pins.find((p) => p._id === selectedPinId) || null;

  return (
    <div className="review-shell">
      <header className="review-topbar">
        <div className="review-brand-group">
          <span className="review-brand-name">clockwrk</span>
          <span className="review-brand-slash">/</span>
          <span className="review-doc-title">{design.title}</span>
        </div>

        <div className="review-topbar-right">
          <button
            type="button"
            onClick={() => setHidePins((prev) => !prev)}
            className={`btn-toggle-pins ${hidePins ? 'is-hidden' : ''}`}
            title={
              hidePins
                ? 'Show all pins on the design'
                : 'Temporarily hide all pins to inspect the clean design'
            }
          >
            {hidePins ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>
              {hidePins ? `Show Pins (${pins.length})` : 'Hide Pins'}
            </span>
          </button>

          <span
            className={`link-role-badge ${
              role === 'team' ? 'is-team' : 'is-client'
            }`}
          >
            {role} link
          </span>

          {role === 'team' && activeActorName && (
            <span className="actor-chip-static">{activeActorName}</span>
          )}

          {role === 'client' && activeActorName && (
            <button
              type="button"
              onClick={() => setClientName('')}
              className="actor-chip-btn"
              title="Change display name"
            >
              {activeActorName}
            </button>
          )}
        </div>
      </header>

      <div className="review-main-split">
        <DesignCanvas
          imageUrl={design.imageUrl}
          elements={design.elements}
          pins={pins}
          selectedPinId={selectedPinId}
          hidePins={hidePins}
          disabled={!activeActorName}
          onSelectPin={(id) => {
            setDraftPin(null);
            setSelectedPinId(id);
          }}
          onRequestNewPin={(coords) => {
            setDraftPin(coords);
            setDraftComment('');
          }}
        />

        <ReviewSidebar
          design={design}
          role={role}
          actorName={activeActorName}
          pins={pins}
          selectedPin={selectedPin}
          history={history}
          verifyResult={verifyResult}
          verifying={verifying}
          approving={approving}
          onSelectPin={(id) => {
            setHidePins(false);
            setSelectedPinId(id);
          }}
          onSendComment={async (pinId, text) => {
            await api.addComment(token, pinId, {
              text,
              actorName: activeActorName,
            });
          }}
          onResolvePin={async (pinId) => {
            await api.resolvePin(token, pinId, activeActorName);
          }}
          onVerifyHistory={async () => {
            setVerifying(true);
            try {
              const res = await api.verifyHistory(token);
              setVerifyResult(res);
            } finally {
              setVerifying(false);
            }
          }}
          onApproveDesign={async () => {
            setApproving(true);
            try {
              await api.approveDesign(token, activeActorName);
            } finally {
              setApproving(false);
            }
          }}
        />

        {draftPin && (
          <div className="modal-backdrop">
            <form onSubmit={handleCreatePin} className="modal-card">
              <div className="modal-header-row">
                <h3 className="modal-title">New Feedback Pin</h3>
                <button
                  type="button"
                  onClick={() => setDraftPin(null)}
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X size={16} />
                </button>
              </div>

              {draftPin.element ? (
                <div className="element-tag-pill">
                  <Tag size={12} />
                  <span>
                    Element: <strong>{draftPin.element.label}</strong>
                  </span>
                </div>
              ) : (
                <p className="modal-coords-note">
                  Canvas point ({draftPin.x.toFixed(1)}%, {draftPin.y.toFixed(1)}%)
                </p>
              )}

              <textarea
                autoFocus
                rows={3}
                value={draftComment}
                onChange={(e) => setDraftComment(e.target.value)}
                placeholder="Describe the change or feedback..."
                className="modal-textarea"
              />

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setDraftPin(null)}
                  className="btn-modal-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPin || !draftComment.trim()}
                  className="btn-modal-drop-pin"
                >
                  {submittingPin ? 'Adding Pin...' : 'Drop Pin'}
                </button>
              </div>
            </form>
          </div>
        )}

        {role === 'client' && !clientName && (
          <div className="modal-backdrop">
            <form onSubmit={handleSaveClientName} className="modal-card">
              <div>
                <span className="modal-kicker">Client Review Link</span>
                <h2 className="modal-title" style={{ marginTop: 4, fontSize: 16 }}>
                  Enter your name to join
                </h2>
                <p className="modal-subtitle">
                  Your name will appear next to your pins and comments in real time.
                </p>
              </div>

              <input
                type="text"
                autoFocus
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Sarah Chen"
                className="modal-input"
              />

              <button type="submit" className="btn-modal-primary">
                Continue to Design
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}