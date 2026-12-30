export function Forbidden({ permission }: { permission: string }) {
  return (
    <section className="forbidden" data-testid="forbidden">
      <p className="code">403</p>
      <h1>The server refused this page</h1>
      <p>
        Your role doesn&apos;t have <code>{permission}</code>. The link was visible, but the check runs on the server for every
        request, so typing the address doesn&apos;t get around it. This attempt was written to the audit log.
      </p>
    </section>
  );
}
