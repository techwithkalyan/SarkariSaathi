import { translateDocument } from '../constants/documentNames';

/* Follow-up answers arrive from the backend as structured data and are written
   out here, with the same dictionaries and document names the cards use. The
   only prose the backend sends is a checked `text` reply (already in this
   language, guarded server-side); everything else is rendered from data. */

const money = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

const bullets = (lines) => lines.map((line) => `- ${line}`).join('\n');

const owners = (names = []) => {
  const shown = names.slice(0, 2).join(', ');
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
};

export const formatReply = (reply, t, language) => {
  if (!reply) return '';

  switch (reply.kind) {
    case 'documents': {
      const lines = (reply.documents || []).map(
        (doc) => `**${translateDocument(doc.name, language)}** — ${owners(doc.schemes)}`
      );
      if (!lines.length) return t('replies.help');
      return [
        t('replies.documentsIntro'),
        bullets(lines),
        t('replies.documentsNote'),
      ].join('\n\n');
    }

    case 'apply': {
      const names = (reply.names || []).filter(Boolean);
      const parts = [t('replies.applyIntro')];
      if (!reply.with_link) parts.push(t('replies.applyNoLink'));
      if (names.length) parts.push(bullets(names));
      return parts.join('\n\n');
    }

    case 'benefits': {
      const rows = (reply.schemes || []).map((scheme) => `**${scheme.name}** — ${money(scheme.amount)}`);
      if (!rows.length) return t('replies.benefitsNone');
      const parts = [t('replies.benefitsIntro'), bullets(rows)];
      if (reply.described_on_card) {
        parts.push(t('replies.benefitsVaries', { count: reply.described_on_card }));
      }
      return parts.join('\n\n');
    }

    case 'category': {
      const category = t(`replies.category_${reply.category}`);
      const names = reply.schemes || [];
      if (!names.length) return t('replies.categoryNone', { category });
      return [t('replies.categoryIntro', { category }), bullets(names)].join('\n\n');
    }

    case 'eligibility':
      return t('replies.eligibility', { count: reply.count });

    case 'text':
      // A question none of the coded answers covered: the backend's models
      // wrote this in the interface language and it passed its checks there.
      return reply.text || t('replies.help');

    case 'empty':
      return t('replies.empty');

    default:
      return t('replies.help');
  }
};
