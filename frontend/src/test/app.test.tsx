import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from '../App';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { Sidebar } from '../components/layout/Sidebar';
import { Building2 } from 'lucide-react';
import { AuthProvider } from '../context/AuthContext';
import { TOKEN_STORAGE_KEY } from '../services/apiClient';
import { authService } from '../services/authService';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateMe: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

describe('SiteSure Frontend Components & Routing', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('redirects unauthenticated visitors to LoginPage and validates login form', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Sign in to your workspace/i)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => {
      expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Company Admin/i }));
    expect(screen.getByPlaceholderText('name@company.com')).toHaveValue('admin@sitesure.dev');
  });

  it('renders role-aware Sidebar navigation items for WORKER vs COMPANY_ADMIN', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-jwt');
    vi.mocked(authService.me).mockResolvedValueOnce({
      user: {
        id: 'u1',
        fullName: 'Usman Ali',
        email: 'worker@sitesure.dev',
        role: 'WORKER',
        isActive: true,
      },
      organization: { id: 'o1', name: 'SiteSure Construction Group', status: 'ACTIVE' },
    });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <Sidebar />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Defects')).toBeInTheDocument();
    });
    expect(screen.queryByText('User Management')).not.toBeInTheDocument();
    expect(screen.queryByText('Reports')).not.toBeInTheDocument();
  });

  it('renders DataTable rows and EmptyState properly', () => {
    const rows: Array<{ id: string; name: string }> = [
      { id: '1', name: 'Residential Tower' },
      { id: '2', name: 'Commercial Plaza' },
    ];
    const { rerender } = render(
      <DataTable<{ id: string; name: string }>
        columns={[{ key: 'name', header: 'Project Name', render: (r) => r.name }]}
        data={rows}
        keyExtractor={(r) => r.id}
      />
    );
    expect(screen.getByText('Residential Tower')).toBeInTheDocument();
    expect(screen.getByText('Commercial Plaza')).toBeInTheDocument();

    rerender(
      <DataTable<{ id: string; name: string }>
        columns={[{ key: 'name', header: 'Project Name', render: (r) => r.name }]}
        data={[]}
        keyExtractor={(r) => r.id}
        emptyState={<EmptyState icon={Building2} title="Empty Table" description="No items yet" />}
      />
    );
    expect(screen.getByText('Empty Table')).toBeInTheDocument();
  });

  it('opens and closes Modal cleanly', async () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Test Modal">
        <p>Modal content body</p>
      </Modal>
    );
    expect(screen.getByText('Test Modal')).toBeInTheDocument();
    expect(screen.getByText('Modal content body')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Close modal/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
