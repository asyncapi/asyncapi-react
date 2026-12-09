describe('AI features', () => {
  const MARKDOWN_URL = 'https://example.com/docs/llms-full.txt';
  const KAFKA_OPERATION = '#operation-send-sendLightMeasurement';
  const MQTT_OPERATION = '#operation-send-turnOn';
  const MENU_ITEM = '[role="menuitem"]';
  const TAB = '[role="tab"]';
  const TAB_PANEL = '[role="tabpanel"]';
  const CODE_BUTTON = /^Code$/;
  const VIEW = 'View as Markdown';
  const PRODUCER = 'kafka.producer(';

  function textsOf(elements: JQuery) {
    return Cypress._.map(elements, 'textContent');
  }

  beforeEach(() => {
    cy.visit('/e2e/sites/standalone-ai.html');
    cy.contains('Streetlights').should('exist');
  });

  function documentMenuTrigger() {
    return cy.get('button[aria-haspopup="menu"]:not([aria-label])');
  }

  describe('Document "Ask AI" menu', () => {
    it('lists the chat and Markdown items', () => {
      documentMenuTrigger().click();
      cy.get(MENU_ITEM)
        .then(textsOf)
        .should('deep.equal', [
          'Open in ChatGPT',
          'Open in Claude',
          VIEW,
          'Copy as Markdown',
        ]);
    });

    it('asks chats to read the hosted Markdown', () => {
      documentMenuTrigger().click();
      cy.contains(MENU_ITEM, 'Open in Claude')
        .should('have.attr', 'href')
        .and('include', 'https://claude.ai/new?q=')
        .and('include', encodeURIComponent(MARKDOWN_URL));
      cy.contains(MENU_ITEM, VIEW).should('have.attr', 'href', MARKDOWN_URL);
    });

    it('works with the keyboard', () => {
      documentMenuTrigger().focus().type('{downArrow}');
      cy.focused().should('have.attr', 'role', 'menuitem');
      cy.focused().type('{esc}');
      cy.get('[role="menu"]').should('not.exist');
      documentMenuTrigger().should('have.focus');
    });

    it('copies the Markdown', () => {
      cy.window().then((win) => {
        cy.stub(win.navigator.clipboard, 'writeText').as('copy').resolves();
      });
      documentMenuTrigger().click();
      cy.contains(MENU_ITEM, 'Copy as Markdown').click();
      cy.get('@copy').should('have.been.calledOnce');
      cy.get('@copy')
        .its('firstCall.args.0')
        .should('include', '# Streetlights 1.0.0');
      cy.contains('Copied as Markdown').should('exist');
    });
  });

  describe('Operation "Ask AI" menu', () => {
    it('links to the operation file next to the hosted Markdown', () => {
      cy.get('button[aria-label="Ask AI about turnOn"]').click();
      cy.contains(MENU_ITEM, VIEW).should(
        'have.attr',
        'href',
        'https://example.com/docs/operations/turnOn.md',
      );
      cy.contains(MENU_ITEM, 'Copy agent prompt').should('exist');
    });
  });

  describe('Code samples', () => {
    it('are collapsed until opened', () => {
      cy.get(KAFKA_OPERATION).within(() => {
        cy.get('[role="tablist"]').should('not.exist');
        cy.contains('button', CODE_BUTTON).click();
        cy.get(TAB)
          .then(textsOf)
          .should('deep.equal', [
            'JavaScript',
            'Python',
            'Rust',
            'Go',
            'Agent prompt',
          ]);
        cy.get(TAB_PANEL).should('contain', PRODUCER);
      });
    });

    it('switch tabs with the arrow keys', () => {
      cy.get(KAFKA_OPERATION).within(() => {
        cy.contains('button', CODE_BUTTON).click();
        cy.contains(TAB, 'JavaScript').type('{rightArrow}');
        cy.focused().should('have.text', 'Python');
        cy.contains(TAB, 'Python').should('have.attr', 'aria-selected', 'true');
        cy.get(TAB_PANEL).should('contain', 'confluent_kafka');
      });
    });

    it('copy the code that is shown', () => {
      cy.window().then((win) => {
        cy.stub(win.navigator.clipboard, 'writeText').as('copy').resolves();
      });
      cy.get(KAFKA_OPERATION).within(() => {
        cy.contains('button', CODE_BUTTON).click();
        cy.get('button[aria-label="Copy code"]').click();
        cy.contains('Copied').should('exist');
      });
      cy.get('@copy').its('firstCall.args.0').should('include', PRODUCER);
    });

    it('fall back to the agent prompt for unsupported protocols', () => {
      cy.get(MQTT_OPERATION).within(() => {
        cy.contains('button', CODE_BUTTON).click();
        cy.contains("Code samples for mqtt aren't available yet").should(
          'exist',
        );
        cy.get(TAB).should('have.length', 1);
        cy.get(TAB_PANEL).should('contain', 'turnOn');
      });
    });
  });

  describe('AsyncAPI 2.x', () => {
    it('converts the document to generate code samples', () => {
      cy.visit('/e2e/sites/standalone-ai-v2.html');
      cy.contains('Accounts').should('exist');
      cy.contains('button', CODE_BUTTON).click();
      cy.get(TAB).first().should('have.text', 'JavaScript');
      cy.get(TAB_PANEL).should('contain', PRODUCER);
    });
  });
});
