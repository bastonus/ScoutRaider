import React, { useEffect, useMemo, useRef } from 'react';
import { X, Table2 } from 'lucide-react';
import { CSV_COLUMNS, ExportService } from '../../logic/ExportService';
import type { CsvColumnKey, ExportPipelineOptions } from '../../logic/ExportService';
import { useApp } from '../../AppContext';

interface CsvSettingsModalProps {
    onClose: () => void;
    csvColumns: CsvColumnKey[];
    onChangeColumns: (cols: CsvColumnKey[]) => void;
    separator: string;
    onChangeSeparator: (sep: string) => void;
    maxPois: number;
    onChangeMaxPois: (val: number) => void;
    onAddJob: () => void;
    enrichedAddresses: Record<string, string>;
}

function parseCSV(csvText: string, separator: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;
    
    for (let i = 0; i < csvText.length; i++) {
        const char = csvText[i];
        const nextChar = csvText[i + 1];
        
        if (inQuotes) {
            if (char === '"') {
                if (nextChar === '"') {
                    currentCell += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentCell += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === separator) {
                currentRow.push(currentCell);
                currentCell = '';
            } else if (char === '\r' && nextChar === '\n') {
                currentRow.push(currentCell);
                rows.push(currentRow);
                currentRow = [];
                currentCell = '';
                i++;
            } else if (char === '\n') {
                currentRow.push(currentCell);
                rows.push(currentRow);
                currentRow = [];
                currentCell = '';
            } else {
                currentCell += char;
            }
        }
    }
    if (currentCell !== '' || currentRow.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
    }
    return rows;
}

export default function CsvSettingsModal({
    onClose, csvColumns, onChangeColumns, separator, onChangeSeparator, maxPois, onChangeMaxPois, onAddJob, enrichedAddresses
}: CsvSettingsModalProps) {
    const { state } = useApp();
    const dialogRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const toggleCol = (key: CsvColumnKey) => {
        if (csvColumns.includes(key)) {
            onChangeColumns(csvColumns.filter(c => c !== key));
        } else {
            onChangeColumns([...csvColumns, key]);
        }
    };

    useEffect(() => {
        const previousFocus = document.activeElement as HTMLElement | null;
        const dialog = dialogRef.current;
        const firstFocusable = dialog?.querySelector<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        (firstFocusable || dialog)?.focus();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onCloseRef.current();
                return;
            }
            if (e.key === 'Tab' && dialogRef.current) {
                const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
                    'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                )).filter((element) => element.offsetParent !== null);
                if (focusable.length === 0) {
                    e.preventDefault();
                    return;
                }
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            previousFocus?.focus?.();
        };
    }, []);

    const previewOptions: ExportPipelineOptions = {
        title: 'Carnet de Scout',
        subtitle: new Date().toLocaleDateString('fr-FR'),
        includeGeneralMap: false,
        includeAnnexes: false,
        version: 'both',
        pdfEngine: 'auto',
        csvColumns,
        csvSeparator: separator === 'tab' ? '\t' : separator,
        csvMaxPois: maxPois,
        enrichedAddresses,
    };

    const previewData = useMemo(() => {
        try {
            const fullCsv = ExportService.generateCSVString(state, previewOptions);
            const sep = separator === 'tab' ? '\t' : separator;
            const parsed = parseCSV(fullCsv, sep);
            return parsed;
        } catch (e) {
            return [];
        }
    }, [state, csvColumns, separator]);

    return (
        <div className="sr-csv-modal-overlay" onClick={onClose} style={{ zIndex: 999999 }}>
            <div
                className="sr-csv-modal"
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="csv-settings-title"
                tabIndex={-1}
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="sr-csv-modal-header">
                    <div className="sr-csv-modal-title">
                        <Table2 size={18} color="var(--accent-default)" aria-hidden="true" />
                        <h2 id="csv-settings-title">Paramètres d'export CSV</h2>
                    </div>
                    <button
                        type="button"
                        className="sr-csv-modal-close"
                        onClick={onClose}
                        aria-label="Fermer les paramètres d'export CSV"
                        title="Fermer"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                {/* Body */}
                <div className="sr-csv-modal-body">
                    {/* Settings column */}
                    <div className="sr-csv-settings">
                        <div>
                            <label className="sr-csv-section-label" htmlFor="csv-separator">Séparateur</label>
                            <select
                                id="csv-separator"
                                className="sr-csv-field"
                                value={separator}
                                onChange={e => onChangeSeparator(e.target.value)}
                            >
                                <option value=";">Point-virgule (;)</option>
                                <option value=",">Virgule (,)</option>
                                <option value="tab">Tabulation (\t)</option>
                            </select>
                        </div>
                        <div>
                            <label className="sr-csv-section-label" htmlFor="csv-max-pois">Nombre max de POI</label>
                            <input
                                id="csv-max-pois"
                                className="sr-csv-field"
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={20}
                                value={maxPois}
                                onChange={e => onChangeMaxPois(parseInt(e.target.value) || 1)}
                            />
                        </div>
                        <div>
                            <div className="sr-csv-section-label">Colonnes à inclure</div>
                            <div className="sr-csv-check-list">
                                {CSV_COLUMNS.map(col => (
                                    <label key={col.key} className="sr-csv-check">
                                        <input
                                            type="checkbox"
                                            checked={csvColumns.includes(col.key)}
                                            onChange={() => toggleCol(col.key)}
                                        />
                                        {col.label}
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Preview column */}
                    <div className="sr-csv-preview">
                        <div className="sr-csv-preview-head">
                            <span>Aperçu ({previewData.length} lignes)</span>
                            <span className="sr-csv-preview-hint">Faites défiler pour voir toutes les colonnes</span>
                        </div>
                        <div
                            className="sr-csv-preview-scroll"
                            tabIndex={0}
                            role="region"
                            aria-label="Aperçu du fichier CSV"
                        >
                            <table className="sr-csv-preview-table">
                                <thead>
                                    <tr>
                                        {previewData[3]?.map((h, i) => (
                                            <th key={i}>
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {/* Structure CSV: [0]=titre projet, [1]=date, [2]=vide, [3]=headers, [4+]=données */}
                                    {previewData.slice(4).map((row, rIdx) => (
                                        <tr key={rIdx}>
                                            {row.map((cell, cIdx) => (
                                                <td key={cIdx}>
                                                    {cell}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                    {previewData.length <= 4 && (
                                        <tr>
                                            <td colSpan={10} className="sr-csv-preview-empty">
                                                {previewData.length === 0 ? 'Chargement ou erreur...' : 'Aucune donnée à afficher'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="sr-csv-modal-footer">
                    <button type="button" onClick={onClose} className="sr-csv-btn sr-csv-btn-secondary">Annuler</button>
                    <button type="button" onClick={() => { onAddJob(); onClose(); }} className="sr-csv-btn sr-csv-btn-primary">Ajouter à la file d'export</button>
                </div>
            </div>
        </div>
    );
}
