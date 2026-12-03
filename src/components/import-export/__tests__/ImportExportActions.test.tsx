import '@testing-library/jest-dom';

import { usePermissions } from '@/hooks/use-user-profile';
import { ThemeProvider } from '@/theme';
import type { GetMeasureTemplatesQuery } from '@/types/__generated__/graphql';
import { fireEvent, render, screen } from '@/utils/tests';

import { ImportExportActions } from '../ImportExportActions';

jest.mock('@/hooks/use-user-profile', () => ({ usePermissions: jest.fn() }));
// The dialog contents and the legacy upload button pull in data hooks of their own;
// only which of them render is under test here.
jest.mock('../ExportPlanDialogContent', () => ({
  ExportPlanDialogContent: () => <div>export-content</div>,
}));
jest.mock('../ImportPlanDialogContent', () => ({
  ImportPlanDialogContent: () => <div>import-content</div>,
}));
jest.mock('../../UploadLegacyDataButton', () => ({
  UploadLegacyDataButton: () => <div>legacy-upload</div>,
}));

const mockUsePermissions = usePermissions as jest.MockedFunction<typeof usePermissions>;

const measureTemplates = {} as NonNullable<GetMeasureTemplatesQuery['framework']>;

function renderActions() {
  return render(
    <ThemeProvider>
      <ImportExportActions measureTemplates={measureTemplates} />
    </ThemeProvider>
  );
}

function setPermissions(overrides: Partial<ReturnType<typeof usePermissions>>) {
  mockUsePermissions.mockReturnValue({
    isFrameworkAdmin: false,
    isAdmin: false,
    isLoading: false,
    create: false,
    view: true,
    edit: false,
    delete: false,
    isLocked: false,
    ...overrides,
  });
}

describe('ImportExportActions', () => {
  it('offers export but not import on a locked plan', () => {
    // The backend reports change=false for a locked plan, whatever the user's roles.
    setPermissions({ isFrameworkAdmin: true, isLocked: true, edit: false });
    renderActions();

    expect(screen.getByLabelText('Export plan data')).toBeInTheDocument();
    expect(screen.queryByLabelText('Import plan data')).not.toBeInTheDocument();
    expect(screen.queryByText('legacy-upload')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Export plan data'));
    expect(screen.getByText('export-content')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Import' })).not.toBeInTheDocument();
  });

  it('offers import and legacy upload to a framework admin who can edit', () => {
    setPermissions({ isFrameworkAdmin: true, edit: true });
    renderActions();

    expect(screen.getByLabelText('Export plan data')).toBeInTheDocument();
    expect(screen.getByLabelText('Import plan data')).toBeInTheDocument();
    expect(screen.getByText('legacy-upload')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Import plan data'));
    expect(screen.getByText('import-content')).toBeInTheDocument();
  });

  it('falls back to the export tab when the plan is locked while the dialog shows import', () => {
    setPermissions({ edit: true });
    const { rerender } = renderActions();
    fireEvent.click(screen.getByLabelText('Import plan data'));
    expect(screen.getByText('import-content')).toBeInTheDocument();

    setPermissions({ edit: false, isLocked: true });
    rerender(
      <ThemeProvider>
        <ImportExportActions measureTemplates={measureTemplates} />
      </ThemeProvider>
    );
    expect(screen.queryByText('import-content')).not.toBeInTheDocument();
    expect(screen.getByText('export-content')).toBeInTheDocument();
  });
});
