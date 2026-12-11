// The DIAL Configuration Wizard: choose DIAL components and models, and download a Docker Compose
// setup that runs with one command. The wizard itself lives in dial-configuration-wizard/ (see its
// README.md); this page holds its markup and starts it in the browser.
import React, { useEffect, useRef } from 'react';
import Layout from '@theme/Layout';
import '@site/dial-configuration-wizard/app/styles.css';

// Each script adds to window.DialWizard what the next ones use, so they load one after the other.
// They load in the browser only: the build renders the empty page around them.
async function loadWizard() {
  await import('@site/dial-configuration-wizard/app/templates.js');
  await import('@site/dial-configuration-wizard/app/yaml.js');
  await import('@site/dial-configuration-wizard/app/zip.js');
  await import('@site/dial-configuration-wizard/app/catalog.js');
  await import('@site/dial-configuration-wizard/app/models.js');
  await import('@site/dial-configuration-wizard/app/services.js');
  await import('@site/dial-configuration-wizard/app/generator.js');
  await import('@site/dial-configuration-wizard/app/ui.js');
  return window.DialWizard;
}

export default function ConfigurationWizard() {
  const root = useRef(null);

  useEffect(() => {
    let unmount = null;
    let left = false;
    loadWizard()
      .then((wizard) => {
        if (!left) unmount = wizard.mountUI(root.current);
      })
      .catch((error) => console.error('The configuration wizard did not load:', error));
    return () => {
      left = true;
      if (unmount) unmount();
    };
  }, []);

  return (
    // wrapperClassName tints the page behind the wizard's cards (app/styles.css).
    <Layout
      title="DIAL Configuration Wizard"
      description="Choose DIAL components and models, and download a ready Docker Compose setup."
      wrapperClassName="dial-wizard-page"
    >
      <div className="dial-wizard" ref={root}>
        <header className="wizard-header">
          <div>
            <h1>DIAL Configuration Wizard</h1>
            <p>Choose components and models. Download a setup that runs with one command.</p>
          </div>
          <div className="wizard-header-actions">
            <label
              className="button button--secondary button--outline"
              title="Open dial-wizard.json from a setup you downloaded earlier"
            >
              <input type="file" id="load-file" accept=".json,application/json" hidden />
              Open a setup
            </label>
            <button type="button" className="button button--secondary button--outline" data-action="reset">
              Start over
            </button>
          </div>
        </header>

        <main className="wizard-layout">
          <div className="wizard-content">
            <section className="panel" aria-labelledby="system-title">
              <h2 id="system-title">Your computer</h2>
              <div id="system" />
            </section>

            <section className="panel" aria-labelledby="components-title">
              <div className="panel-head">
                <h2 id="components-title">Components</h2>
                <p className="muted">Anything a component needs is added for you.</p>
              </div>
              <div id="components" />
            </section>

            <section className="panel" aria-labelledby="models-title">
              <div className="panel-head">
                <h2 id="models-title">Models</h2>
                <p className="muted">
                  Local models run without keys. This page never asks for a provider's key: you add
                  it to the setup&apos;s <code>.env</code> after the download.
                </p>
              </div>
              <div id="models" />
            </section>

            <section className="panel" aria-labelledby="advanced-title">
              <details id="advanced-details">
                <summary>
                  <h2 id="advanced-title">Users and ports</h2>
                </summary>
                <div id="advanced" />
              </details>
            </section>
          </div>

          <aside className="wizard-sidebar" aria-label="Your setup">
            <div className="wizard-sidebar-inner" id="summary" />
          </aside>
        </main>

        <div className="mobile-bar" id="mobile-bar" />

        <dialog id="explore" aria-labelledby="explore-title">
          <div className="explore">
            <div className="explore-head">
              <h2 id="explore-title">Files in your setup</h2>
              <button type="button" className="icon-button" data-action="close-explore" aria-label="Close">
                &times;
              </button>
            </div>
            <div className="explore-body">
              <nav className="file-list" id="file-list" aria-label="Files" />
              <div className="file-view">
                <div className="file-view-head">
                  <code id="file-name" />
                  <div className="file-view-actions">
                    <button
                      type="button"
                      className="button button--secondary button--outline button--sm"
                      data-action="copy-file"
                    >
                      Copy
                    </button>
                    <button
                      type="button"
                      className="button button--secondary button--outline button--sm"
                      data-action="download-file"
                    >
                      Download file
                    </button>
                  </div>
                </div>
                <pre id="file-content" tabIndex={0} />
              </div>
            </div>
          </div>
        </dialog>

        <div className="toast" id="toast" role="status" aria-live="polite" />
      </div>
    </Layout>
  );
}
