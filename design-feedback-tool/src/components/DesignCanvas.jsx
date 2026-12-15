import { useRef, useState } from 'react';
import './DesignCanvas.css';

export function DesignCanvas({
  imageUrl,
  elements = [],
  pins = [],
  selectedPinId,
  hidePins = false,
  disabled = false,
  onSelectPin,
  onRequestNewPin,
}) {
  const imgRef = useRef(null);
  const [hoveredElement, setHoveredElement] = useState(null);

  const getRelativePercentCoords = (e) => {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;

    const x = Number(
      Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(2)
    );
    const y = Number(
      Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(2)
    );
    return { x, y };
  };

  // Pick the smallest bounding box containing (x, y) so nested buttons beat outer cards
  const findTightestElement = (x, y) => {
    const matches = elements.filter(
      (el) => x >= el.x && x <= el.x + el.w && y >= el.y && y <= el.y + el.h
    );
    if (matches.length === 0) return null;
    return matches.reduce((smallest, curr) =>
      curr.w * curr.h < smallest.w * smallest.h ? curr : smallest
    );
  };

  const handleMouseMove = (e) => {
    if (disabled || elements.length === 0) return;
    const coords = getRelativePercentCoords(e);
    if (!coords) return;
    setHoveredElement(findTightestElement(coords.x, coords.y));
  };

  const handleCanvasClick = (e) => {
    if (disabled) return;
    const coords = getRelativePercentCoords(e);
    if (!coords) return;
    const matched = findTightestElement(coords.x, coords.y);
    onRequestNewPin({ x: coords.x, y: coords.y, element: matched });
  };

  return (
    <div className="canvas-viewport">
      <div
        className={`artboard-frame ${!disabled ? 'can-pin' : ''}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredElement(null)}
        onClick={handleCanvasClick}
      >
        <img
          ref={imgRef}
          src={imageUrl}
          alt="Design mockup"
          className="artboard-image"
          draggable={false}
        />

        {hoveredElement && !hidePins && (
          <div
            className="ai-element-box"
            style={{
              left: `${hoveredElement.x}%`,
              top: `${hoveredElement.y}%`,
              width: `${hoveredElement.w}%`,
              height: `${hoveredElement.h}%`,
            }}
          >
            <span className="ai-element-tag">{hoveredElement.label}</span>
          </div>
        )}

        {!hidePins &&
          pins.map((pin) => {
            const isSelected = pin._id === selectedPinId;
            return (
              <button
                key={pin._id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPin(pin._id);
                }}
                style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                className={`canvas-pin ${
                  pin.status === 'resolved' ? 'is-resolved' : 'is-open'
                } ${isSelected ? 'is-selected' : ''}`}
                title={`#${pin.pinNumber} • ${pin.createdByName}${
                  pin.elementLabel ? ` (${pin.elementLabel})` : ''
                }`}
              >
                {pin.pinNumber}
              </button>
            );
          })}
      </div>

      {hidePins && pins.length > 0 && (
        <div className="canvas-hidden-pill">
          Pins hidden ({pins.length}) — click <strong>Show Pins</strong> in the top bar to restore
        </div>
      )}
    </div>
  );
}