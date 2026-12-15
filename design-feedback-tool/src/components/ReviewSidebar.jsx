import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import './ReviewSidebar.css';

const ACTION_LABELS = {
  design_uploaded: 'Design Uploaded',
  pin_added: 'Pin Added',
  comment_added: 'Comment Added',
  pin_resolved: 'Pin Resolved',
  design_approved: 'Design Approved',
};

function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ReviewSidebar({
  design,
  role,
  actorName,
  pins = [],
  selectedPin,
  history = [],
  verifyResult,
  verifying,
  approving,
  onSelectPin,
  onSendComment,
  onResolvePin,
  onVerifyHistory,
  onApproveDesign,
}) {
  const [activeTab, setActiveTab] = useState('pins');
  const [pinFilter, setPinFilter] = useState('all');
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);

  const messagesEndRef = useRef(null);

  // Mobile draggable bottom sheet state
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const [sheetHeight, setSheetHeight] = useState(() =>
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.44) : 340
  );
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef({
    startY: 0,
    startHeight: 0,
    moved: false,
  });

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = (e) => {
      setIsMobile(e.matches);
      if (e.matches) {
        setSheetHeight(Math.round(window.innerHeight * 0.44));
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-raise sheet slightly on mobile if user taps a pin while sheet is collapsed
  useEffect(() => {
    if (isMobile && selectedPin && sheetHeight < 250) {
      setSheetHeight(Math.round(window.innerHeight * 0.56));
    }
  }, [isMobile, selectedPin?._id]);

  // Auto-scroll chat thread when new comments arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedPin?._id, selectedPin?.comments?.length]);

  const getBounds = () => {
    const vh = window.innerHeight;
    return {
      min: 118,
      mid: Math.round(vh * 0.44),
      max: Math.max(320, vh - 54), // leaves the 48px topbar accessible
    };
  };

  const handleDragPointerDown = (e) => {
    if (!isMobile) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startY: e.clientY,
      startHeight: sheetHeight,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleDragPointerMove = (e) => {
    if (!isDragging) return;
    const deltaY = dragStateRef.current.startY - e.clientY;
    if (Math.abs(deltaY) > 5) {
      dragStateRef.current.moved = true;
    }
    const { min, max } = getBounds();
    const nextHeight = Math.max(
      min,
      Math.min(max, dragStateRef.current.startHeight + deltaY)
    );
    setSheetHeight(nextHeight);
  };

  const handleDragPointerUp = (e) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);

    const { min, mid, max } = getBounds();

    // If user tapped the handle rather than dragging, toggle between expanded and mid
    if (!dragStateRef.current.moved) {
      setSheetHeight((prev) => (prev > mid + 80 ? mid : max));
      return;
    }

    // Gentle magnetic snap near top or bottom detents
    setSheetHeight((prev) => {
      if (prev > max - 45) return max;
      if (prev < min + 35) return min;
      return prev;
    });
  };

  const isExpandedOnMobile =
    isMobile && sheetHeight > (typeof window !== 'undefined' ? window.innerHeight * 0.65 : 500);

  const openPins = pins.filter((p) => p.status === 'open');
  const resolvedPins = pins.filter((p) => p.status === 'resolved');

  const filteredPins = pins.filter((p) => {
    if (pinFilter === 'open') return p.status === 'open';
    if (pinFilter === 'resolved') return p.status === 'resolved';
    return true;
  });

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!selectedPin || !replyText.trim() || !actorName) return;
    setSendingReply(true);
    try {
      await onSendComment(selectedPin._id, replyText.trim());
      setReplyText('');
    } catch (err) {
      alert(err.message);
    } finally {
      setSendingReply(false);
    }
  };

  const handleResolveClick = async (pinId) => {
    setResolvingId(pinId);
    try {
      await onResolvePin(pinId);
    } catch (err) {
      alert(err.message);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <aside
      className={`review-sidebar ${isDragging ? 'is-dragging' : ''}`}
      style={isMobile ? { height: `${sheetHeight}px` } : undefined}
    >
      {/* Mobile Draggable Bottom-Sheet Handle */}
      <div
        className="sidebar-drag-handle"
        onPointerDown={handleDragPointerDown}
        onPointerMove={handleDragPointerMove}
        onPointerUp={handleDragPointerUp}
        onPointerCancel={handleDragPointerUp}
      >
        <div style={{ width: 26 }} />
        <div className="sidebar-drag-pill-wrap">
          <span className="sidebar-drag-pill" />
          <span className="sidebar-drag-hint">
            {isExpandedOnMobile ? 'Drag down to view design' : 'Drag up to read full chat'}
          </span>
        </div>
        <button
          type="button"
          className="btn-sheet-expand"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            const { mid, max } = getBounds();
            setSheetHeight(isExpandedOnMobile ? mid : max);
          }}
          title={isExpandedOnMobile ? 'Restore half view' : 'Expand chat to top'}
        >
          {isExpandedOnMobile ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
      </div>

      {/* Design Status & Team Approval Bar */}
      <div className="sidebar-header">
        <div className="sidebar-status-group">
          <span
            className={`design-status-badge ${
              design.status === 'approved' ? 'is-approved' : 'is-review'
            }`}
          >
            {design.status === 'approved' ? 'Approved' : 'In Review'}
          </span>
          <span className="sidebar-pin-summary">
            {openPins.length} open • {resolvedPins.length} resolved
          </span>
        </div>

        {role === 'team' && design.status !== 'approved' && (
          <button
            type="button"
            disabled={openPins.length > 0 || approving}
            onClick={onApproveDesign}
            className="btn-approve-design"
            title={
              openPins.length > 0
                ? 'Resolve all open pins before approving'
                : 'Approve this design'
            }
          >
            <CheckCircle2 size={13} />
            <span>{approving ? 'Approving...' : 'Approve'}</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="sidebar-tabs">
        <button
          type="button"
          onClick={() => setActiveTab('pins')}
          className={`sidebar-tab-btn ${activeTab === 'pins' ? 'is-active' : ''}`}
        >
          <MessageSquare size={13} />
          <span>Pins ({pins.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`sidebar-tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
        >
          <History size={13} />
          <span>History ({history.length})</span>
        </button>
      </div>

      {activeTab === 'pins' ? (
        <div className="sidebar-pins-body">
          {/* Filter Chips */}
          <div className="pin-filter-bar">
            {[
              { id: 'all', label: `All (${pins.length})` },
              { id: 'open', label: `Open (${openPins.length})` },
              { id: 'resolved', label: `Resolved (${resolvedPins.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPinFilter(tab.id)}
                className={`pin-filter-chip ${
                  pinFilter === tab.id ? 'is-active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Pin Selector Strip */}
          {filteredPins.length === 0 ? (
            <div className="sidebar-empty-note">
              Click anywhere on the design canvas to drop a feedback pin.
            </div>
          ) : (
            <div className="pin-list-strip">
              {filteredPins.map((pin) => {
                const isSelected = selectedPin?._id === pin._id;
                const firstComment = pin.comments?.[0];
                return (
                  <button
                    key={pin._id}
                    type="button"
                    onClick={() => onSelectPin(pin._id)}
                    className={`pin-item-card ${isSelected ? 'is-selected' : ''}`}
                  >
                    <div className="pin-item-top">
                      <span className="pin-item-meta">
                        <span
                          className={`pin-number-dot ${
                            pin.status === 'resolved' ? 'is-resolved' : 'is-open'
                          }`}
                        >
                          {pin.pinNumber}
                        </span>
                        <span>{pin.elementLabel || pin.createdByName}</span>
                      </span>
                      <span className="pin-reply-count">
                        {pin.comments?.length || 1} msg
                      </span>
                    </div>
                    {firstComment && (
                      <p className="pin-item-preview">{firstComment.text}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Pin Conversation Thread */}
          {selectedPin && (
            <div className="pin-thread-panel">
              <div className="pin-thread-header">
                <div className="pin-thread-title-group">
                  <span className="pin-thread-title">
                    Pin #{selectedPin.pinNumber}
                  </span>
                  {selectedPin.elementLabel && (
                    <span
                      className="element-tag-pill"
                      title={selectedPin.elementLabel}
                    >
                      <Tag size={11} />
                      <span>{selectedPin.elementLabel}</span>
                    </span>
                  )}
                </div>

                {selectedPin.status === 'resolved' ? (
                  <span className="resolved-pill-tag">Resolved</span>
                ) : (
                  role === 'team' && (
                    <button
                      type="button"
                      disabled={resolvingId === selectedPin._id}
                      onClick={() => handleResolveClick(selectedPin._id)}
                      className="btn-resolve-pin"
                    >
                      <CheckCircle2 size={12} />
                      <span>
                        {resolvingId === selectedPin._id
                          ? 'Resolving...'
                          : 'Resolve'}
                      </span>
                    </button>
                  )
                )}
              </div>

              <div className="thread-messages-scroll">
                {selectedPin.comments?.map((c, idx) => (
                  <div
                    key={c._id || idx}
                    className={`chat-bubble ${
                      c.authorRole === 'team' ? 'is-team' : ''
                    }`}
                  >
                    <div className="chat-bubble-meta">
                      <div className="chat-author-row">
                        <span className="chat-author-name">{c.authorName}</span>
                        <span
                          className={`chat-role-tag ${
                            c.authorRole === 'team' ? 'is-team' : 'is-client'
                          }`}
                        >
                          {c.authorRole}
                        </span>
                      </div>
                      <span className="chat-time">{formatTime(c.createdAt)}</span>
                    </div>
                    <p className="chat-body-text">{c.text}</p>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleReplySubmit} className="thread-reply-form">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to thread..."
                  className="thread-reply-input"
                  disabled={!actorName || sendingReply}
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || !actorName || sendingReply}
                  className="btn-send-reply"
                  title="Send reply"
                >
                  <Send size={14} />
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* Tamper-Evident Audit History Tab */
        <div className="sidebar-history-body">
          <div className="history-verify-bar">
            <button
              type="button"
              disabled={verifying}
              onClick={onVerifyHistory}
              className="btn-verify-chain"
            >
              <ShieldCheck size={14} color="#0d99ff" />
              <span>
                {verifying ? 'Verifying SHA-256 Chain...' : 'Verify History Integrity'}
              </span>
            </button>

            {verifyResult && (
              <div
                className={`verify-banner ${
                  verifyResult.valid ? 'is-valid' : 'is-invalid'
                }`}
              >
                {verifyResult.valid ? (
                  <>
                    <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>
                      Chain intact — verified {verifyResult.checkedCount} tamper-proof records.
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>
                      Integrity failed at #{verifyResult.brokenAtSeq}: {verifyResult.reason}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="history-log-list">
            {[...history].reverse().map((entry) => (
              <div key={entry._id || entry.seq} className="history-entry-card">
                <div className="history-entry-top">
                  <span className="history-action-label">
                    {ACTION_LABELS[entry.action] || entry.action}
                    {entry.payload?.pinNumber ? ` (#${entry.payload.pinNumber})` : ''}
                  </span>
                  <span className="history-seq-tag">#{entry.seq}</span>
                </div>
                <div className="history-actor-line">
                  {entry.actorName} ({entry.actorRole}) • {formatTime(entry.createdAt)}
                </div>
                <div className="history-hash-line">
                  sha256: {entry.hash?.slice(0, 16)}…
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}