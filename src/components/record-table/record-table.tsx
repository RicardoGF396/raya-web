import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ContextMenu } from '@base-ui/react/context-menu';
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowsDownUp,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  FunnelSimple,
  MagnifyingGlass,
} from '@phosphor-icons/react';
import {
  Button,
  ButtonGroup,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Skeleton,
  Spinner,
  toast,
} from 'rgf-ds';
import { EmptyState } from '@/components/empty-state';
import { cn } from '@/lib/cn';

/**
 * The app's record table, drawn like Attio's and laid out like the attendance grid.
 *
 * - One bar on top holds everything that acts on the list: sort, filter, the figures, search and
 *   the page's own buttons (`actions`).
 * - The sheet fills the width: the last column stretches to the edge. Below the last
 *   row the page's grey shows, so it is plain where the table ends.
 * - Body cells are a faint grey; header, footer and the first column are white. A cell that can be changed says so on
 *   hover: a text cell turns into an input on click (Enter saves, Escape leaves), a select cell
 *   shows its chevron and opens its options.
 * - The first column stays put; once the table scrolls sideways it casts a light shadow. When a
 *   row has a page of its own, the name in that column is the link to it, with a faint underline.
 * - Whatever else a row can do (cancel, deactivate…) is on its right-click menu.
 *
 * Its props began as DataTableShell's, so pages moved over by changing the import.
 *
 * TODO(rgf-ds): DataTableShell should offer this layout (DS-14) and a ContextMenu (DS-15).
 */

export interface RecordMetric {
  label: string;
  value: string;
  /// Kept for DataTableShell compatibility; not drawn.
  spark?: number[];
}

export interface SelectOption {
  value: string;
  label: ReactNode;
}

/// A cell that changes in place.
export type CellEditor<T> =
  | {
      kind: 'text';
      value: (row: T) => string;
      /// Saves the new text. The input stays, disabled and with a spinner, until it resolves; a
      /// rejection keeps it open. The page says what went wrong; the table says when it worked.
      onCommit: (row: T, value: string) => Promise<unknown>;
      /// What sits before the text and stays while it is edited, such as the avatar.
      prefix?: (row: T) => ReactNode;
      /// The text may be left empty, which saves `''` (a name may not; an address may).
      optional?: boolean;
      /// The longest text the API takes.
      maxLength?: number;
      /// Shown in the empty input, such as what the field is for.
      placeholder?: string;
    }
  | {
      kind: 'select';
      value: (row: T) => string;
      options: SelectOption[] | ((row: T) => SelectOption[]);
      /// Saves the choice. The cell shows a spinner and takes no other choice until it resolves.
      /// The page says what went wrong; the table says when it worked.
      onSelect: (row: T, value: string) => Promise<unknown>;
    };

export interface RecordColumn<T> {
  key: string;
  label: string;
  icon?: ReactNode;
  /// Numbers and money read best right-aligned, as in a spreadsheet.
  align?: 'left' | 'right';
  /// Starting width in pixels; the user can drag it wider.
  width?: number;
  headClass?: string;
  cellClass?: string;
  cell: (row: T) => ReactNode;
  /// Makes the column sortable; returns the value to sort by.
  sort?: (row: T) => string | number | null;
  /// The footer under this column, over the rows shown (cancelled rows left out).
  total?: (rows: T[]) => ReactNode;
  /// When the cell can be changed in place, and whether it can for this row.
  editor?: CellEditor<T>;
  editable?: (row: T) => boolean;
}

/// What a row's right-click menu can ask of the table.
export interface RowMenuHelpers {
  /// Turns the first column into an input, for pages where a click on the name opens the detail.
  editPrimary: () => void;
}

export interface RecordTableProps<T> {
  metrics?: RecordMetric[];
  /// Accepted for DataTableShell compatibility: there is no period filter here.
  hidePeriodFilter?: boolean;
  filterItems: Record<string, string>;
  filterGroups?: Array<{ label: string; keys: string[] }>;
  matchesFilter: (row: T, filter: string) => boolean;
  matchesSearch: (row: T, query: string) => boolean;
  searchPlaceholder?: string;
  primaryHeader: string;
  primaryIcon?: ReactNode;
  primaryHeadClass?: string;
  primaryCell: (row: T) => ReactNode;
  primarySort?: (row: T) => string | number | null;
  /// The row's name in words, for the toast that confirms a change. Defaults to `primarySort`
  /// when that is text.
  rowName?: (row: T) => string;
  primaryTotal?: (rows: T[]) => ReactNode;
  /// The row's own page: the name becomes the link to it.
  primaryHref?: (row: T) => string;
  /// The row's detail in place (a drawer): the name opens it, drawn like the link.
  onPrimaryOpen?: (row: T) => void;
  /// The first column changes in place: on click, or from the row menu when it is a link.
  primaryEditor?: Extract<CellEditor<T>, { kind: 'text' }>;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  columns: Array<RecordColumn<T>>;
  rows: T[];
  getRowId: (row: T) => string;
  isRowCancelled?: (row: T) => boolean;
  /// Items of the row's right-click menu (DropdownMenuItem works inside it).
  rowActions?: (row: T, helpers: RowMenuHelpers) => ReactNode;
  entityPlural: string;
  /// Where the chosen filter is remembered. Defaults to `entityPlural`.
  storageKey?: string;
  /// The page's own buttons (alta, registrar…), at the end of the bar. The empty state does not
  /// repeat them: one button per action, a row away.
  actions?: ReactNode;
  /// The empty state's line on how the list gets filled.
  emptyDescription?: ReactNode;
  /// What the list is of (a week picker…), at the start of the bar.
  leading?: ReactNode;
  /// Extra classes for the sheet.
  className?: string;
  /// Server mode: the page owns the search and the filter and sends them to the API, so the table
  /// stops filtering by itself (pass `matchesFilter`/`matchesSearch` that accept everything).
  search?: { value: string; onChange: (value: string) => void };
  filter?: { value: string; onChange: (value: string) => void };
  /// Server mode: `rows` is one page of `total`; a bar under the table moves between pages.
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
  };
  /// The next page is on its way: the rows shown are the previous ones.
  loading?: boolean;
}

const PRIMARY = 'primary';
/// DataTableShell's key for its primary column (DS-12); accepted so pages need not change.
const LEGACY_PRIMARY = '__primary__';

// Every cell carries its right and bottom rule; `border-separate` because sticky cells lose their
// borders under `border-collapse`.
const RULE = 'border-b border-r border-border';
// Body cells: a faint grey that sets the content apart from the white header and footer. The
// pinned cell needs it solid, or the scrolled cells show through.
const BODY = 'bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))]';
const BODY_HOVER = 'group-hover:bg-[color-mix(in_oklab,var(--muted)_90%,var(--card))]';
// A cell that changes in place goes a step darker than its row under the pointer, so it is plain
// which cell a click will edit. Marked important: it has to win over the row's own hover.
const EDITABLE_HOVER = 'hover:bg-[color-mix(in_oklab,var(--muted),var(--foreground)_7%)]!';
const PINNED = 'sticky left-0';
// The name that leads to the row's detail: a faint underline that darkens on hover.
const LINK =
  'underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-muted-foreground focus-visible:decoration-foreground focus-visible:outline-none';
// Only once the table has scrolled sideways: the pinned column floats over the rest.
const PINNED_SHADOW =
  'shadow-[6px_0_8px_-6px_color-mix(in_oklab,var(--foreground)_25%,transparent)]';

type SortValue = string | number | null;

function compare(a: SortValue, b: SortValue): number {
  if (a === b) return 0;
  if (a === null) return 1; // empty values last, in both directions
  if (b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'es-MX', { numeric: true, sensitivity: 'base' });
}

function readFilter(key: string, items: Record<string, string>): string {
  const first = Object.keys(items)[0] ?? '';
  try {
    const saved = localStorage.getItem(`raya:tabla:${key}:filtro`);
    return saved && saved in items ? saved : first;
  } catch {
    return first;
  }
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="text-muted-foreground [&>svg]:size-3.5">{icon}</span>
      {children}
      <CaretDown aria-hidden className="size-3 text-muted-foreground" />
    </>
  );
}

export function RecordTable<T>({
  metrics = [],
  filterItems,
  filterGroups,
  matchesFilter,
  matchesSearch,
  searchPlaceholder = 'Buscar…',
  primaryHeader,
  primaryIcon,
  primaryHeadClass,
  primaryCell,
  primarySort,
  rowName,
  primaryTotal,
  primaryHref,
  onPrimaryOpen,
  primaryEditor,
  defaultSort,
  columns,
  rows,
  getRowId,
  isRowCancelled,
  rowActions,
  entityPlural,
  storageKey = entityPlural,
  actions,
  emptyDescription,
  leading,
  className,
  search,
  filter: controlledFilter,
  pagination,
  loading = false,
}: RecordTableProps<T>) {
  const [localFilter, setFilterState] = useState(() => readFilter(storageKey, filterItems));
  const [localQuery, setLocalQuery] = useState('');
  const filter = controlledFilter?.value ?? localFilter;
  const query = search?.value ?? localQuery;
  const setQuery = search?.onChange ?? setLocalQuery;
  const [sorting, setSorting] = useState<SortingState>(() => {
    if (defaultSort) {
      const id = defaultSort.key === LEGACY_PRIMARY ? PRIMARY : defaultSort.key;
      return [{ id, desc: defaultSort.dir === 'desc' }];
    }
    return primarySort ? [{ id: PRIMARY, desc: false }] : [];
  });
  /// The text cell being edited: row id and column id.
  const [editing, setEditing] = useState<{ row: string; column: string } | null>(null);
  // Cells whose change is on its way to the API, as `row:column`: each shows a spinner meanwhile.
  const [saving, setSaving] = useState<ReadonlySet<string>>(() => new Set());
  const nameOf = (record: T) => {
    const name = rowName?.(record) ?? primarySort?.(record);
    return typeof name === 'string' ? name : null;
  };

  /// Saves a cell, with its spinner while it goes and a toast once it is saved. A failure is the
  /// page's to explain (it knows the error); here it only stops the spinner.
  const saveCell = async (
    record: T,
    rowId: string,
    column: string,
    label: string,
    save: () => Promise<unknown>,
    // A rename confirms the new name, not the one the row had.
    name: string | null = nameOf(record),
  ) => {
    const key = `${rowId}:${column}`;
    setSaving((current) => new Set(current).add(key));
    try {
      await save();
      toast.success('Cambio guardado', { description: name ? `${name} · ${label}` : label });
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };
  const [scrolled, setScrolled] = useState(false);

  const setFilter = (next: string) => {
    if (controlledFilter) {
      controlledFilter.onChange(next);
      return;
    }
    setFilterState(next);
    try {
      localStorage.setItem(`raya:tabla:${storageKey}:filtro`, next);
    } catch {
      // Private windows may refuse storage; the filter just is not remembered.
    }
  };

  const visible = useMemo(() => {
    const term = query.trim();
    return rows.filter(
      (row) => matchesFilter(row, filter) && (term === '' || matchesSearch(row, term)),
    );
  }, [rows, filter, query, matchesFilter, matchesSearch]);

  const columnDefs = useMemo<Array<ColumnDef<T, SortValue>>>(() => {
    const sortingFn = (a: Row<T>, b: Row<T>, id: string) =>
      compare(a.getValue<SortValue>(id), b.getValue<SortValue>(id));
    return [
      {
        id: PRIMARY,
        accessorFn: (row) => primarySort?.(row) ?? null,
        enableSorting: Boolean(primarySort),
        sortingFn,
        size: 280,
        minSize: 160,
      },
      ...columns.map((column): ColumnDef<T, SortValue> => ({
        id: column.key,
        accessorFn: (row) => column.sort?.(row) ?? null,
        enableSorting: Boolean(column.sort),
        sortingFn,
        size: column.width ?? 180,
        minSize: 80,
      })),
    ];
  }, [columns, primarySort]);

  const table = useReactTable({
    data: visible,
    columns: columnDefs,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: (row) => getRowId(row),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    columnResizeMode: 'onChange',
    enableSortingRemoval: false,
  });

  const byKey = new Map(columns.map((column) => [column.key, column]));
  const sortable = [
    ...(primarySort ? [{ id: PRIMARY, label: primaryHeader }] : []),
    ...columns
      .filter((column) => column.sort)
      .map((column) => ({ id: column.key, label: column.label })),
  ];
  const current = sorting[0];
  const sortLabel = sortable.find((option) => option.id === current?.id)?.label;
  const counted = visible.filter((row) => !isRowCancelled?.(row));
  const shownCount = pagination?.total ?? counted.length;
  const nothingYet =
    rows.length === 0 && query.trim() === '' && filter === Object.keys(filterItems)[0];
  const grouped = new Set(filterGroups?.flatMap((group) => group.keys) ?? []);
  const loose = Object.keys(filterItems).filter((key) => !grouped.has(key));
  const leafColumns = table.getVisibleLeafColumns();
  // The first load: nothing to show yet, so the table draws its own shape instead.
  const skeleton = loading && table.getRowModel().rows.length === 0;
  // The last column takes whatever width is left, so the sheet reaches the edge without an empty
  // column after it (table-layout: fixed gives the leftover to a column with no width).
  const lastId = leafColumns[leafColumns.length - 1]?.id;
  const widthOf = (id: string, size: number) => (id === lastId ? undefined : size);

  const pinned = (extra?: string) => cn(PINNED, scrolled && PINNED_SHADOW, extra);
  /// Whether a click on this cell edits it, the same test `renderCell` makes.
  const editableCell = (record: T, id: string) => {
    if (id === PRIMARY) return Boolean(primaryEditor) && !onPrimaryOpen && !primaryHref;
    const column = byKey.get(id);
    return Boolean(column?.editor && (column.editable?.(record) ?? true));
  };

  const renderCell = (record: T, rowId: string, id: string) => {
    if (id === PRIMARY) {
      if (primaryEditor && editing?.row === rowId && editing.column === PRIMARY) {
        return (
          <TextEditor
            label={primaryHeader}
            prefix={primaryEditor.prefix?.(record)}
            initial={primaryEditor.value(record)}
            optional={primaryEditor.optional}
            maxLength={primaryEditor.maxLength}
            placeholder={primaryEditor.placeholder}
            onCommit={(value) =>
              saveCell(
                record,
                rowId,
                PRIMARY,
                primaryHeader,
                () => primaryEditor.onCommit(record, value),
                value,
              )
            }
            onDone={() => setEditing(null)}
          />
        );
      }
      if (onPrimaryOpen) {
        return (
          <button
            type="button"
            onClick={() => onPrimaryOpen(record)}
            className={cn(LINK, 'max-w-full cursor-pointer text-left')}
          >
            {primaryCell(record)}
          </button>
        );
      }
      if (primaryHref) {
        return (
          <Link to={primaryHref(record)} className={LINK}>
            {primaryCell(record)}
          </Link>
        );
      }
      if (primaryEditor) {
        return (
          <button
            type="button"
            // The text cursor says "this is text you can change" before the click.
            className="flex h-full w-full cursor-text items-center text-left"
            onClick={() => setEditing({ row: rowId, column: PRIMARY })}
            aria-label={`Editar ${primaryHeader.toLowerCase()}`}
          >
            {primaryCell(record)}
          </button>
        );
      }
      return primaryCell(record);
    }

    const column = byKey.get(id);
    if (!column) return null;
    const editor = column.editor && (column.editable?.(record) ?? true) ? column.editor : null;
    if (!editor) return column.cell(record);

    if (editor.kind === 'text') {
      if (editing?.row === rowId && editing.column === id) {
        return (
          <TextEditor
            label={column.label}
            prefix={editor.prefix?.(record)}
            initial={editor.value(record)}
            optional={editor.optional}
            maxLength={editor.maxLength}
            placeholder={editor.placeholder}
            onCommit={(value) =>
              saveCell(record, rowId, id, column.label, () => editor.onCommit(record, value))
            }
            onDone={() => setEditing(null)}
          />
        );
      }
      return (
        <button
          type="button"
          className="flex h-full w-full cursor-text items-center text-left"
          onClick={() => setEditing({ row: rowId, column: id })}
          aria-label={`Editar ${column.label.toLowerCase()}`}
        >
          {column.cell(record)}
        </button>
      );
    }

    const options = typeof editor.options === 'function' ? editor.options(record) : editor.options;
    const selected = editor.value(record);
    const busy = saving.has(`${rowId}:${id}`);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          render={
            <button
              type="button"
              aria-label={`Cambiar ${column.label.toLowerCase()}`}
              aria-busy={busy || undefined}
              className="group/cell flex h-full w-full items-center gap-2 text-left outline-none disabled:cursor-progress"
            />
          }
        >
          <span className={cn('min-w-0 flex-1 truncate transition-opacity', busy && 'opacity-50')}>
            {column.cell(record)}
          </span>
          {busy ? (
            // While the change is on its way the cell says so, where the chevron would be.
            <Spinner aria-label="Guardando" className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            // The chevron says "this is a choice" only when the pointer is on it.
            <CaretDown
              aria-hidden
              className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/cell:opacity-100 group-focus-visible/cell:opacity-100 group-data-[popup-open]/cell:opacity-100"
            />
          )}
        </DropdownMenuTrigger>
        {/* TODO(rgf-ds): DropdownMenuContent takes its trigger's width; a cell can be the width of
            the table, so the menu sizes to its options instead, within bounds (DS-20). */}
        <DropdownMenuContent align="start" className="w-max min-w-48 max-w-72">
          {options.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onClick={() => {
                if (option.value === selected) return;
                void saveCell(record, rowId, id, column.label, () =>
                  editor.onSelect(record, option.value),
                ).catch(() => undefined);
              }}
            >
              <span
                className="min-w-0 flex-1 truncate"
                title={typeof option.label === 'string' ? option.label : undefined}
              >
                {option.label}
              </span>
              {option.value === selected ? <Check aria-hidden className="size-3.5" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  return (
    <div className={cn('flex min-h-0 min-w-0 flex-col', className)}>
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-4">
        {leading}
        {sortable.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              <Chip icon={<ArrowsDownUp aria-hidden />}>
                <span className="text-muted-foreground">Ordenado por</span>
                <span className="font-medium">{sortLabel ?? 'nada'}</span>
              </Chip>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Columna</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={current?.id ?? ''}
                  onValueChange={(id: string) => setSorting([{ id, desc: current?.desc ?? false }])}
                >
                  {sortable.map((option) => (
                    <DropdownMenuRadioItem key={option.id} value={option.id}>
                      {option.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Dirección</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={current?.desc ? 'desc' : 'asc'}
                  onValueChange={(dir: string) =>
                    current && setSorting([{ id: current.id, desc: dir === 'desc' }])
                  }
                >
                  <DropdownMenuRadioItem value="asc">Ascendente</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="desc">Descendente</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {Object.keys(filterItems).length > 1 ? (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              <Chip icon={<FunnelSimple aria-hidden />}>
                <span className="text-muted-foreground">Filtro</span>
                <span className="font-medium">{filterItems[filter]}</span>
              </Chip>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuRadioGroup
                value={filter}
                onValueChange={(next: string) => setFilter(next)}
              >
                {loose.map((key) => (
                  <DropdownMenuRadioItem key={key} value={key}>
                    {filterItems[key]}
                  </DropdownMenuRadioItem>
                ))}
                {filterGroups
                  ?.filter((group) => group.keys.length > 0)
                  .map((group) => (
                    <DropdownMenuGroup key={group.label}>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                      {group.keys.map((key) => (
                        <DropdownMenuRadioItem key={key} value={key}>
                          {filterItems[key]}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuGroup>
                  ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        <div className="ml-auto flex items-center gap-3">
          <InputGroup className="h-8 w-60">
            <InputGroupAddon>
              <MagnifyingGlass aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
          </InputGroup>
          {actions}
        </div>
      </div>

      {metrics.length > 0 ? (
        // The page's figures get a row of their own, under the bar: they are read, not clicked.
        <dl className="flex shrink-0 items-stretch overflow-x-auto border-b border-border bg-card">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="flex min-w-44 flex-col gap-0.5 border-r border-border px-4 py-3"
            >
              <dt className="text-[0.8rem] text-muted-foreground">{metric.label}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {skeleton ? <Skeleton className={cn(BAR, 'my-1 h-5 w-24')} /> : metric.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div
        className="min-h-0 overflow-auto"
        onScroll={(event) => setScrolled(event.currentTarget.scrollLeft > 0)}
      >
        <table
          aria-busy={skeleton || undefined}
          className="table-fixed border-separate border-spacing-0 text-sm"
          // Never narrower than the page; wider when the columns need it.
          style={{ width: `max(100%, ${table.getTotalSize()}px)` }}
        >
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const id = header.column.id;
                  const column = byKey.get(id);
                  const sorted = header.column.getIsSorted();
                  const label = id === PRIMARY ? primaryHeader : (column?.label ?? '');
                  const icon = id === PRIMARY ? primaryIcon : column?.icon;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      style={{ width: widthOf(header.column.id, header.getSize()) }}
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : undefined
                      }
                      className={cn(
                        RULE,
                        'sticky top-0 z-10 h-10 bg-card px-3 text-left text-[0.8rem] font-medium whitespace-nowrap',
                        id === PRIMARY && pinned(cn('z-30', primaryHeadClass)),
                        column?.headClass,
                      )}
                    >
                      <button
                        type="button"
                        disabled={!header.column.getCanSort()}
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex max-w-full items-center gap-1.5 truncate enabled:hover:text-foreground disabled:cursor-default"
                      >
                        {icon ? (
                          <span className="shrink-0 text-muted-foreground [&>svg]:size-3.5">
                            {icon}
                          </span>
                        ) : null}
                        <span className="truncate">{label}</span>
                        {sorted === 'asc' ? (
                          <ArrowUp aria-hidden className="size-3 shrink-0 text-muted-foreground" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown
                            aria-hidden
                            className="size-3 shrink-0 text-muted-foreground"
                          />
                        ) : null}
                      </button>
                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Ancho de ${label}`}
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        onDoubleClick={() => header.column.resetSize()}
                        className={cn(
                          'absolute top-0 right-0 h-full w-1 cursor-col-resize touch-none select-none hover:bg-primary/40',
                          header.column.getIsResizing() && 'bg-primary/60',
                        )}
                      />
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className={cn(loading && !skeleton && 'opacity-60 transition-opacity')}>
            {skeleton ? (
              <SkeletonRows
                columns={leafColumns.map((column) => ({
                  id: column.id,
                  primary: column.id === PRIMARY,
                  align: byKey.get(column.id)?.align,
                  width: widthOf(column.id, column.getSize()),
                }))}
                avatar={Boolean(primaryEditor?.prefix)}
                pinnedClass={pinned('z-10')}
              />
            ) : table.getRowModel().rows.length === 0 ? null : (
              table.getRowModel().rows.map((row) => {
                const record = row.original;
                const cancelled = isRowCancelled?.(record) ?? false;
                const cells = (
                  <>
                    {row.getVisibleCells().map((cell) => {
                      const id = cell.column.id;
                      const column = byKey.get(id);
                      return (
                        <td
                          key={cell.id}
                          style={{ width: widthOf(cell.column.id, cell.column.getSize()) }}
                          className={cn(
                            RULE,
                            // The first column is white, like the header: it names the row, and
                            // the grey is kept for what the row holds.
                            id === PRIMARY ? 'bg-card' : BODY,
                            BODY_HOVER,
                            editableCell(record, id) && EDITABLE_HOVER,
                            'h-10 truncate px-3 py-0',
                            id === PRIMARY && pinned('z-10 font-medium'),
                            column?.align === 'right' && 'text-right tabular-nums',
                            cancelled && 'text-muted-foreground',
                            cancelled && id === PRIMARY && 'line-through',
                            column?.cellClass,
                          )}
                        >
                          {renderCell(record, row.id, id)}
                        </td>
                      );
                    })}
                  </>
                );
                const helpers: RowMenuHelpers = {
                  editPrimary: () => setEditing({ row: row.id, column: PRIMARY }),
                };
                const menu = rowActions?.(record, helpers);
                return menu ? (
                  <ContextMenu.Root key={row.id}>
                    <ContextMenu.Trigger render={<tr className="group" />}>
                      {cells}
                    </ContextMenu.Trigger>
                    <RowMenu>{menu}</RowMenu>
                  </ContextMenu.Root>
                ) : (
                  <tr key={row.id} className="group">
                    {cells}
                  </tr>
                );
              })
            )}
          </tbody>

          <tfoot>
            <tr>
              {leafColumns.map((column) => {
                const id = column.id;
                const spec = byKey.get(id);
                return (
                  <td
                    key={id}
                    className={cn(
                      RULE,
                      'h-10 truncate bg-card px-3 text-[0.8rem] text-muted-foreground',
                      id === PRIMARY && pinned('z-10 text-right'),
                      spec?.align === 'right' && 'text-right tabular-nums',
                    )}
                  >
                    {skeleton ? (
                      id === PRIMARY ? (
                        <Skeleton className={cn(BAR, 'ml-auto h-3 w-16')} />
                      ) : null
                    ) : id === PRIMARY ? (
                      <>
                        <span className="font-medium text-foreground tabular-nums">
                          {shownCount}
                        </span>{' '}
                        {entityPlural}
                        {primaryTotal ? <> · {primaryTotal(counted)}</> : null}
                      </>
                    ) : spec?.total ? (
                      <span className="font-medium text-foreground">{spec.total(counted)}</span>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      {pagination ? <Pager {...pagination} /> : null}

      {!loading && table.getRowModel().rows.length === 0 ? (
        nothingYet ? (
          <EmptyState
            icon={primaryIcon}
            title={`Todavía no hay ${entityPlural}`}
            description={emptyDescription}
          />
        ) : (
          <EmptyState
            icon={<MagnifyingGlass aria-hidden />}
            title="Nada coincide"
            description="Prueba con otras palabras o con otro filtro."
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('');
                setFilter(Object.keys(filterItems)[0] ?? '');
              }}
            >
              Quitar búsqueda y filtro
            </Button>
          </EmptyState>
        )
      ) : null}
    </div>
  );
}

/**
 * A cell turned input, in place: same text, same spot, the avatar still beside it. Nothing frames
 * it; the caret and the selected text are what say it is being edited. Enter or leaving the cell
 * saves, Escape puts the old value back.
 */
function TextEditor({
  label,
  prefix,
  initial,
  optional = false,
  maxLength,
  placeholder,
  onCommit,
  onDone,
}: {
  label: string;
  prefix?: ReactNode;
  initial: string;
  optional?: boolean;
  maxLength?: number;
  placeholder?: string;
  onCommit: (value: string) => Promise<unknown>;
  onDone: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Escape blurs too; this keeps that blur from saving.
  const cancelled = useRef(false);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const commit = async () => {
    const next = value.trim();
    // An emptied required field puts the old text back rather than saving nothing.
    if ((next === '' && !optional) || next === initial.trim()) {
      onDone();
      return;
    }
    setSaving(true);
    try {
      await onCommit(next);
      onDone();
    } catch {
      // The page already said what went wrong; the text stays so it can be fixed.
      setSaving(false);
      input.current?.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelled.current = true;
      onDone();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      void commit();
    }
  };

  return (
    <span className="flex h-full min-w-0 items-center gap-2">
      {prefix}
      <input
        ref={input}
        value={value}
        disabled={saving}
        aria-label={label}
        maxLength={maxLength}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (!saving && !cancelled.current) void commit();
        }}
        className="h-full min-w-0 flex-1 cursor-text border-0 bg-transparent p-0 [font:inherit] text-inherit caret-primary outline-none placeholder:text-muted-foreground selection:bg-primary/20 disabled:opacity-60"
      />
      {saving ? (
        <Spinner aria-label="Guardando" className="size-3.5 shrink-0 text-muted-foreground" />
      ) : null}
    </span>
  );
}

/// The right-click menu of a row, drawn like rgf-ds's dropdown menu. TODO(rgf-ds): DS-15.
function RowMenu({ children }: { children: ReactNode }) {
  return (
    <ContextMenu.Portal>
      <ContextMenu.Positioner className="isolate z-50 outline-none">
        <ContextMenu.Popup className="z-50 max-h-(--available-height) min-w-48 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
          {children}
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  );
}

function Pager({
  page,
  pageSize,
  total,
  onPageChange,
}: NonNullable<RecordTableProps<unknown>['pagination']>) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex h-12 shrink-0 items-center justify-end gap-3 border-t border-border bg-card px-4 text-[0.8rem] text-muted-foreground">
      <span className="tabular-nums">
        <span className="font-medium text-foreground">
          {from}–{to}
        </span>{' '}
        de {total}
      </span>
      <ButtonGroup>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Página anterior"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <CaretLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Página siguiente"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          <CaretRight aria-hidden />
        </Button>
      </ButtonGroup>
    </div>
  );
}

// The skeleton's bars: the design system's muted grey all but vanishes on the grey body cells, so
// they take a tone of the text colour that reads on white and on grey alike.
// TODO(rgf-ds): Skeleton could take a tone for surfaces that are not white.
const BAR = 'bg-foreground/8';

// Bar widths for the skeleton rows, varied so the rows read as names and figures, not stripes.
const SKELETON_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/12', 'w-7/12', 'w-1/3', 'w-3/5', 'w-2/5'];
const SKELETON_ROWS = 8;

/**
 * Rows standing in for the ones still loading, drawn with the table's own lines and colours: white
 * first column (with the avatar's circle when the table has avatars), grey body, figures on the
 * right. The header, bar and footer stay real, so nothing moves when the rows arrive.
 */
type SkeletonAlign = 'left' | 'right' | 'center';
export interface SkeletonColumn {
  width?: number;
  align?: SkeletonAlign;
}

function SkeletonRows({
  columns,
  avatar,
  pinnedClass,
}: {
  columns: Array<{ id: string; primary: boolean; align?: SkeletonAlign; width?: number }>;
  avatar: boolean;
  pinnedClass?: string;
}) {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }, (_, row) => (
        <tr key={row} aria-hidden>
          {columns.map((column, index) => (
            <td
              key={column.id}
              style={{ width: column.width }}
              className={cn(
                RULE,
                'h-10 px-3 py-0',
                column.primary ? cn('bg-card', pinnedClass) : BODY,
              )}
            >
              <span
                className={cn(
                  'flex items-center gap-2',
                  column.align === 'right' && 'justify-end',
                  column.align === 'center' && 'justify-center',
                )}
              >
                {column.primary && avatar ? (
                  <Skeleton className={cn(BAR, 'size-6 shrink-0 rounded-full')} />
                ) : null}
                <Skeleton
                  className={cn(
                    BAR,
                    'h-3',
                    column.align === 'right'
                      ? 'w-16'
                      : column.align === 'center'
                        ? 'w-5'
                        : SKELETON_WIDTHS[(row * 3 + index) % SKELETON_WIDTHS.length],
                  )}
                />
              </span>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/**
 * The whole table while a page cannot draw it yet, because even its columns wait on the data
 * (a week's payroll). Same bar, figures, header and rows as RecordTable, without the controls.
 */
export function RecordTableSkeleton({
  columns = 5,
  metrics = 0,
  avatar = true,
  bar = true,
  className,
}: {
  /// How many columns, or each column's width and alignment for a table laid out its own way.
  columns?: number | SkeletonColumn[];
  metrics?: number;
  avatar?: boolean;
  /// The search and filter bar above the table; off for a table that has none of its own.
  bar?: boolean;
  className?: string;
}) {
  const specs =
    typeof columns === 'number'
      ? Array.from({ length: columns }, (_, index) => ({
          id: String(index),
          primary: index === 0,
          align: index > 1 ? ('right' as const) : undefined,
          width: index === 0 ? 260 : index === columns - 1 ? undefined : 160,
        }))
      : columns.map((column, index) => ({ ...column, id: String(index), primary: index === 0 }));
  return (
    <div
      role="status"
      aria-label="Cargando la tabla"
      className={cn('flex min-h-0 min-w-0 flex-col', className)}
    >
      {bar ? (
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-4">
          <Skeleton className={cn(BAR, 'h-7 w-20')} />
          <Skeleton className={cn(BAR, 'h-7 w-24')} />
          <Skeleton className={cn(BAR, 'ml-auto h-7 w-56')} />
        </div>
      ) : null}
      {metrics > 0 ? (
        <div className="flex shrink-0 border-b border-border bg-card">
          {Array.from({ length: metrics }, (_, index) => (
            <div
              key={index}
              className="flex min-w-44 flex-col gap-2 border-r border-border px-4 py-3"
            >
              <Skeleton className={cn(BAR, 'h-3 w-20')} />
              <Skeleton className={cn(BAR, 'h-5 w-24')} />
            </div>
          ))}
        </div>
      ) : null}
      <table className="w-full table-fixed border-separate border-spacing-0 text-sm" aria-hidden>
        <thead>
          <tr>
            {specs.map((spec) => (
              <th
                key={spec.id}
                style={{ width: spec.width }}
                className={cn(RULE, 'h-10 bg-card px-3')}
              >
                <Skeleton
                  className={cn(
                    BAR,
                    spec.align === 'center' ? 'mx-auto h-3 w-8' : 'h-3 w-20',
                    spec.align === 'right' && 'ml-auto',
                  )}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <SkeletonRows columns={specs} avatar={avatar} />
        </tbody>
      </table>
    </div>
  );
}
