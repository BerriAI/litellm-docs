import React from 'react';

export function SmartApprovalsHero() {
  return (
    <figure
      data-full-width
      style={{
        width: 'min(1200px, calc(100% - 32px))',
        margin: '0 auto 28px',
      }}
    >
      <img
        src="/img/smart-budget-approvals/hero.png"
        alt="Smart Budgets mockup showing Alex Rivera's budget request review and a cost-per-PR comparison chart"
        style={{
          display: 'block',
          width: '100%',
          height: 'auto',
          borderRadius: 14,
          boxShadow: '0 18px 44px -18px rgba(1, 23, 190, 0.35)',
        }}
      />
      <figcaption style={{marginTop: 8, textAlign: 'center'}}>
        Preview mockup with sample data. The routing and savings shown are illustrative.
      </figcaption>
    </figure>
  );
}

export function ProductScreenshot({src, alt, children}) {
  return (
    <figure
      data-full-width
      style={{
        width: 'min(1080px, calc(100% - 32px))',
        margin: '36px auto',
      }}
    >
      <a href={src} aria-label={'View full-size image. ' + alt} style={{display: 'block'}}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            borderRadius: 14,
            border: '1px solid #dce3ef',
          }}
        />
      </a>
      <figcaption
        style={{
          maxWidth: 760,
          margin: '12px auto 0',
          color: '#637089',
          fontSize: 13,
          lineHeight: 1.6,
          textAlign: 'center',
        }}
      >
        {children} <a href={src}>View full size</a>.
      </figcaption>
    </figure>
  );
}

const pings = [
  {
    initials: 'AR',
    name: 'Alex Rivera',
    meta: '4:58 PM · Checkout & Payments',
    text: 'Hit my $500 Claude Code cap digging into auth middleware. Can you bump me to $750?',
  },
  {
    initials: 'ML',
    name: 'Maya Lin',
    meta: '5:02 PM · Core Platform',
    text: "Blocked on OAuth failover tests at $485 / $500. Need $750 to finish this week's release.",
  },
  {
    initials: 'JL',
    name: 'Jordan Lee',
    meta: '5:09 PM · Checkout & Payments',
    text: 'Claude Code stopped mid-Terraform diff. Can I get $650?',
  },
  {
    initials: 'DP',
    name: 'Devon Park',
    meta: '5:14 PM · Core Platform',
    text: 'At 89% of my monthly cap working on SAML isolation. Requesting $700.',
  },
];

export function InboundSlackRequests() {
  return (
    <figure style={{margin: '32px 0'}}>
      <div
        style={{
          borderRadius: 14,
          border: '1px solid #e5e7eb',
          background: '#f8fafc',
          padding: '24px 26px',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            color: '#64748b',
            textAlign: 'center',
            marginBottom: 18,
          }}
        >
          Example budget requests in Slack
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.35fr) 36px minmax(0, 1fr)',
            gap: 12,
            alignItems: 'center',
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
            {pings.map((p) => (
              <div
                key={p.name}
                style={{
                  background: '#ffffff',
                  border: '1px solid #e5e7eb',
                  borderRadius: 10,
                  padding: '11px 14px',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                }}
              >
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 7,
                    background: '#eef2ff',
                    color: '#0017b7',
                    fontSize: 11,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {p.initials}
                </div>
                <div>
                  <div style={{display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 12.5}}>
                    <strong style={{color: '#0f172a'}}>{p.name}</strong>
                    <span style={{fontSize: 11, color: '#64748b'}}>{p.meta}</span>
                  </div>
                  <div style={{fontSize: 12.5, color: '#475569', lineHeight: 1.45, marginTop: 2}}>
                    {p.text}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{textAlign: 'center', fontSize: 20, color: '#64748b', fontWeight: 600}}>
            <span aria-hidden="true">›</span>
          </div>

          <div
            style={{
              background: '#ffffff',
              border: '1px dashed #cbd5e1',
              borderRadius: 12,
              padding: 18,
            }}
          >
            <div style={{fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginBottom: 10}}>
              What the reviewer still needs to know
            </div>
            <div
              style={{
                fontSize: 12.5,
                color: '#be123c',
                background: '#fff1f2',
                border: '1px solid #fecdd3',
                borderRadius: 8,
                padding: '9px 11px',
                marginBottom: 12,
                fontWeight: 500,
                lineHeight: 1.45,
              }}
            >
              "Alex spent $50 on Opus at 5pm. What was he actually doing in there?"
            </div>
            <div style={{fontSize: 12.5, color: '#475569', lineHeight: 1.6}}>
              <div>• How does cost per PR compare across the team?</div>
              <div>• What work accounted for the spend?</div>
              <div>• Which models did the work use?</div>
            </div>
          </div>
        </div>
      </div>
      <figcaption
        style={{
          textAlign: 'center',
          fontSize: 12.5,
          color: '#64748b',
          marginTop: 10,
        }}
      >
        A Slack request explains why someone needs more budget, but it can leave the reviewer looking elsewhere for usage details.
      </figcaption>
    </figure>
  );
}
