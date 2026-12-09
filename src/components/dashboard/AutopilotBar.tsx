// Shared "autopilot" status bar. Appears at the top of every dashboard screen
// to reassure the user that Agent Winnie is running and they don't need to do anything.
// The pulse animation is defined globally in globals.css (@keyframes pulse).

export function AutopilotBar({ message }: { message: string }) {
  return (
    <div
      style={{
        background: "var(--ds-ok-bg)",
        border: "1px solid var(--ds-ok-border)",
        borderRadius: "14px",
        padding: "11px 18px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        marginBottom: "20px",
      }}
    >
      <span
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          background: "var(--ds-ok)",
          flexShrink: 0,
          animation: "pulse 2s infinite",
        }}
      />
      <span style={{ fontSize: "14px", color: "var(--ds-ok-strong)", fontWeight: 510 }}>
        {message}
      </span>
    </div>
  )
}
