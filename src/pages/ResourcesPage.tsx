import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ResourceCategory, ResourceItem, ResourceKind } from '../types';
import { canManageResources } from '../lib/permissions';
import { formatDateShort } from '../lib/format';
import { LIBRARY_ARCHIVE_IMAGE } from '../lib/mediaAssets';
import {
  formatFileSize,
  getUploadedFile,
  saveUploadedFile,
  triggerBlobDownload,
} from '../lib/fileStore';
import { ImageWithFallback } from '../components/ImageWithFallback';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';

const ALL_CATEGORIES = Object.values(ResourceCategory);

const CATEGORY_KANJI: Record<ResourceCategory, string> = {
  [ResourceCategory.MEXT_PREPARATION]: '国費',
  [ResourceCategory.MATHEMATICS]: '数学',
  [ResourceCategory.PHYSICS]: '物理',
  [ResourceCategory.CHEMISTRY]: '化学',
  [ResourceCategory.JAPANESE_LANGUAGE]: '日本語',
  [ResourceCategory.PREVIOUS_YEAR_QUESTIONS]: '過去問',
  [ResourceCategory.DOCUMENTATION]: '資料',
  [ResourceCategory.GENERAL_JAPAN]: '日本',
};

export function ResourcesPage() {
  const { currentUser, resources, addResource, deleteResource, incrementResourceDownload, pushToast } =
    useHub();
  const canManage = currentUser ? canManageResources(currentUser.role) : false;

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [kindFilter, setKindFilter] = useState<'all' | ResourceKind>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewResource, setPreviewResource] = useState<ResourceItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResourceItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ResourceCategory>(ResourceCategory.MEXT_PREPARATION);
  const [kind, setKind] = useState<ResourceKind>('document');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources
      .filter((r) => (selectedCategory === 'ALL' ? true : r.category === selectedCategory))
      .filter((r) => (kindFilter === 'all' ? true : r.kind === kindFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }, [resources, selectedCategory, kindFilter, query]);

  /** Strictly real featured resource: highest downloads, falling back to most recently uploaded */
  const featuredResource = useMemo(() => {
    if (resources.length === 0) return null;
    return [...resources].sort((a, b) => {
      if (b.downloads !== a.downloads) return b.downloads - a.downloads;
      return b.uploadedAt.localeCompare(a.uploadedAt);
    })[0];
  }, [resources]);

  const handleDownload = async (res: ResourceItem) => {
    if (res.kind === 'link' && res.externalUrl) {
      await incrementResourceDownload(res.id);
      window.open(res.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      if (res.fileKey) {
        const blob = await getUploadedFile(res.fileKey);
        if (blob) {
          triggerBlobDownload(blob, res.fileName || 'jtj-document');
          await incrementResourceDownload(res.id);
          pushToast('Download started', res.fileName, 'success');
          return;
        }
      }
      const fallbackText = res.sampleContent || `${res.title}\n\n${res.description}`;
      triggerBlobDownload(
        new Blob([fallbackText], { type: res.mimeType || 'text/plain' }),
        res.fileName || `${res.id}.txt`,
      );
      await incrementResourceDownload(res.id);
      pushToast('Download started', res.fileName || res.title, 'success');
    } catch {
      pushToast('Download failed', 'Could not retrieve file.', 'error');
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      let ok = false;
      if (kind === 'link') {
        if (!externalUrl.trim()) {
          pushToast('Missing link URL', 'Enter a valid resource URL.', 'error');
          setSubmitting(false);
          return;
        }
        const normalizedUrl = /^https?:\/\//i.test(externalUrl.trim())
          ? externalUrl.trim()
          : `https://${externalUrl.trim()}`;
        ok = await addResource({
          title: title.trim(),
          description: description.trim(),
          category,
          kind: 'link',
          externalUrl: normalizedUrl,
          fileName: '',
          fileSize: 0,
          mimeType: '',
          fileKey: '',
          sampleContent: '',
        });
      } else {
        let fileKey = '';
        let fileName = `${title.trim().replace(/\s+/g, '-')}.txt`;
        let fileSize = 0;
        let mimeType = 'text/plain';
        let sampleContent = '';

        if (selectedFile) {
          fileKey = `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
          await saveUploadedFile(fileKey, selectedFile);
          fileName = selectedFile.name;
          fileSize = selectedFile.size;
          mimeType = selectedFile.type || 'application/octet-stream';
        } else {
          sampleContent = `JTJ — Journey to Japan\n${title.trim()}\n\nCategory: ${category}\n\n${description.trim()}\n`;
          fileSize = sampleContent.length;
        }

        ok = await addResource({
          title: title.trim(),
          description: description.trim(),
          category,
          kind: 'document',
          externalUrl: '',
          fileKey,
          fileName,
          fileSize,
          mimeType,
          sampleContent,
        });
      }
      if (ok) {
        setTitle('');
        setDescription('');
        setExternalUrl('');
        setSelectedFile(null);
        setUploadOpen(false);
      }
    } catch {
      pushToast('Upload error', 'Could not save the document.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-[#E2DACB] bg-[#24344D]">
        <ImageWithFallback
          src={LIBRARY_ARCHIVE_IMAGE}
          alt="Minimalist Japanese cedar reading room overlooking a quiet garden"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="JTJ Library"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#24344D]/88 via-[#24344D]/62 to-[#24344D]/32"
          aria-hidden="true"
        />
        <div className="relative z-10 px-6 py-9 sm:px-9 sm:py-11 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-xs font-serif tracking-[0.2em] text-[#E9B9C2]">
              図書館 — Shared Archive
            </div>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-[#F7F3EA]">
              Study Resources
            </h1>
            <p className="mt-2 text-sm text-[#F7F3EA]/85 leading-relaxed">
              Curated past examinations, subject notes, Japanese language guides, and MEXT
              documentation accessible only to approved JTJ members.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#F7F3EA] text-[#24344D] rounded-lg hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Resource</span>
            </button>
          )}
        </div>
      </section>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#828078] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, subjects, or authors…"
            className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-[#E2DACB] rounded-lg text-[#292A28] placeholder:text-[#828078] focus:outline-none focus:border-[#24344D]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#828078] hover:text-[#24344D] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#EFE9DC] border border-[#E2DACB] rounded-lg shrink-0 self-start">
          {(['all', 'document', 'link'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setKindFilter(item)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                kindFilter === item
                  ? 'bg-white text-[#24344D] shadow-xs'
                  : 'text-[#5C5B56] hover:text-[#24344D]'
              }`}
            >
              {item === 'all' ? 'All types' : item === 'document' ? 'Documents' : 'Links'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 paper-card rounded-xl p-2.5 sm:p-3">
          <div className="px-2.5 py-1 font-serif text-xs font-semibold text-[#24344D]">
            Shelves · 分類
          </div>
          <nav
            className="mt-1 flex lg:flex-col gap-1 lg:gap-0 lg:space-y-0.5 overflow-x-auto no-scrollbar lg:overflow-visible flex-nowrap"
            aria-label="Resource categories"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`shrink-0 lg:w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === 'ALL'
                  ? 'bg-[#F7F3EA] text-[#24344D] font-semibold'
                  : 'text-[#5C5B56] hover:text-[#24344D] hover:bg-[#F7F3EA]/60'
              }`}
            >
              <span className="truncate">All resources</span>
              <span className="font-mono tabular-nums text-[11px] text-[#828078]">
                {resources.length}
              </span>
            </button>
            {ALL_CATEGORIES.map((cat) => {
              const count = resources.filter((r) => r.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 lg:w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-[#F7F3EA] text-[#24344D] font-semibold'
                      : 'text-[#5C5B56] hover:text-[#24344D] hover:bg-[#F7F3EA]/60'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5 min-w-0">
                    <span className="font-serif text-[10px] text-[#C83D35]/80 shrink-0">
                      {CATEGORY_KANJI[cat]}
                    </span>
                    <span className="truncate">{cat}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[#828078] shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9 space-y-5">
          {featuredResource && selectedCategory === 'ALL' && kindFilter === 'all' && !query.trim() && (
            <section className="rounded-xl border border-[#C83D35]/30 bg-[#FBF0F2]/55 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C83D35]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="font-serif tracking-[0.08em]">
                    今週のおすすめ — Featured Resource of the Week
                  </span>
                </div>
                <h2 className="mt-1.5 font-serif text-lg font-semibold text-[#24344D]">
                  {featuredResource.title}
                </h2>
                <p className="mt-1 text-xs text-[#5C5B56] line-clamp-2 max-w-2xl">
                  {featuredResource.description}
                </p>
                <div className="mt-2 text-[11px] text-[#828078]">
                  <span className="font-medium text-[#7A8972]">{featuredResource.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{featuredResource.authorName}</span>
                  {featuredResource.downloads > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {featuredResource.downloads} opens
                      </span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDownload(featuredResource)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#C83D35] hover:bg-[#AA3029] rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap"
              >
                {featuredResource.kind === 'link' ? (
                  <>
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Featured</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Featured</span>
                  </>
                )}
              </button>
            </section>
          )}
          {filtered.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-5 h-5" />}
              title={
                resources.length === 0
                  ? 'No resources have been added yet.'
                  : 'No matching entries on this shelf.'
              }
              description={
                resources.length === 0
                  ? canManage
                    ? 'Add your first MEXT study guide or external reference using Add Resource.'
                    : 'Shared study guides uploaded by JTJ managers will appear here.'
                  : 'Try a different search term or return to all library categories.'
              }
              actionLabel={resources.length > 0 ? 'Show all resources' : undefined}
              onAction={
                resources.length > 0
                  ? () => {
                      setQuery('');
                      setSelectedCategory('ALL');
                      setKindFilter('all');
                    }
                  : undefined
              }
            />
          ) : (
            <div className="paper-card rounded-xl divide-y divide-[#ECE5D8] overflow-hidden">
              {filtered.map((res) => (
                <article
                  key={res.id}
                  className="p-5 sm:p-6 hover:bg-[#F7F3EA]/45 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg bg-[#F7F3EA] border border-[#E2DACB] flex items-center justify-center text-[#7A8972] shrink-0 mt-0.5">
                      {res.kind === 'link' ? (
                        <Link2 className="w-4 h-4" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setPreviewResource(res)}
                        className="text-left font-serif text-[15px] sm:text-[16px] font-semibold text-[#24344D] hover:text-[#C83D35] transition-colors cursor-pointer break-words block w-full"
                      >
                        {res.title}
                      </button>
                      <p className="text-xs text-[#5C5B56] mt-1 leading-relaxed break-words line-clamp-2">
                        {res.description}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#828078]">
                        <span className="text-[#7A8972] font-medium">{res.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{res.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateShort(res.uploadedAt)}</span>
                        {res.kind === 'document' && res.fileSize > 0 ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatFileSize(res.fileSize)}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 self-end sm:self-center w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#ECE5D8]">
                    <button
                      type="button"
                      onClick={() => void handleDownload(res)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#24344D] bg-[#F7F3EA] border border-[#E2DACB] rounded-lg hover:bg-[#EFE9DC] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {res.kind === 'link' ? (
                        <>
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open link</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </>
                      )}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(res)}
                        className="p-2 rounded-lg text-[#828078] hover:text-[#C83D35] hover:bg-[#F9EBEA] transition-colors cursor-pointer"
                        aria-label={`Delete ${res.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(previewResource)}
        onClose={() => setPreviewResource(null)}
        title={previewResource?.title ?? ''}
        subtitle={
          previewResource
            ? `${previewResource.category} · ${previewResource.authorName} · ${formatDateShort(previewResource.uploadedAt)}`
            : undefined
        }
      >
        {previewResource && (
          <div className="space-y-4">
            <p className="text-sm text-[#5C5B56] leading-relaxed">{previewResource.description}</p>
            {previewResource.sampleContent && (
              <pre className="p-4 rounded-lg bg-[#F7F3EA] border border-[#E2DACB] text-xs font-mono text-[#292A28] whitespace-pre-wrap break-words leading-relaxed max-w-full overflow-x-auto">
                {previewResource.sampleContent}
              </pre>
            )}
            {previewResource.externalUrl && (
              <div className="p-3 rounded-lg bg-[#F7F3EA] border border-[#E2DACB] text-xs font-mono text-[#24344D] break-all">
                {previewResource.externalUrl}
              </div>
            )}
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewResource(null)}
                className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleDownload(previewResource)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
              >
                {previewResource.kind === 'link' ? (
                  <>
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Link</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Add resource to library"
        subtitle="Resource metadata is saved in Firestore for approved members."
      >
        <form onSubmit={handleCreateResource} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFE9DC] rounded-lg border border-[#E2DACB]">
            <button
              type="button"
              onClick={() => setKind('document')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                kind === 'document' ? 'bg-white text-[#24344D]' : 'text-[#5C5B56]'
              }`}
            >
              Document / Note
            </button>
            <button
              type="button"
              onClick={() => setKind('link')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                kind === 'link' ? 'bg-white text-[#24344D]' : 'text-[#5C5B56]'
              }`}
            >
              External Link
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Title</label>
            <input
              type="text"
              required
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ResourceCategory)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
            >
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#24344D] mb-1">Description</label>
            <textarea
              required
              rows={3}
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg resize-none"
            />
          </div>
          {kind === 'link' ? (
            <div>
              <label className="block text-xs font-semibold text-[#24344D] mb-1">External URL</label>
              <input
                type="url"
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2DACB] rounded-lg"
              />
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center border border-dashed border-[#CFC6B4] rounded-lg py-6 px-4 bg-[#F7F3EA] hover:border-[#24344D] transition-colors cursor-pointer text-center">
              <Upload className="w-5 h-5 text-[#7A8972] mb-1.5" />
              <span className="text-xs font-semibold text-[#24344D]">
                {selectedFile ? selectedFile.name : 'Choose PDF, DOCX, TXT, or CSV'}
              </span>
              <span className="text-[11px] text-[#828078] mt-0.5">
                {selectedFile
                  ? formatFileSize(selectedFile.size)
                  : 'Optional — defaults to a downloadable study note (file binaries stay on your browser unless linked externally)'}
              </span>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.md,.csv,.png,.jpg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </label>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#24344D] border border-[#E2DACB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteResource(deleteTarget.id);
        }}
        title="Remove resource"
        description={`Delete "${deleteTarget?.title}" from the shared JTJ library?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
