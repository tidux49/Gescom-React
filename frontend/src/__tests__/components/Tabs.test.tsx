import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

function SampleTabs({ defaultValue = 'tab1' }: { defaultValue?: string }) {
  return (
    <Tabs defaultValue={defaultValue}>
      <TabsList>
        <TabsTrigger value="tab1">Onglet 1</TabsTrigger>
        <TabsTrigger value="tab2">Onglet 2</TabsTrigger>
        <TabsTrigger value="tab3" disabled>Désactivé</TabsTrigger>
      </TabsList>
      <TabsContent value="tab1"><p>Contenu onglet 1</p></TabsContent>
      <TabsContent value="tab2"><p>Contenu onglet 2</p></TabsContent>
      <TabsContent value="tab3"><p>Contenu onglet 3</p></TabsContent>
    </Tabs>
  );
}

describe('Tabs component', () => {
  it('renders all tab triggers', () => {
    render(<SampleTabs />);
    expect(screen.getByRole('tab', { name: /onglet 1/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /onglet 2/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /désactivé/i })).toBeInTheDocument();
  });

  it('shows content of the default tab', () => {
    render(<SampleTabs defaultValue="tab1" />);
    expect(screen.getByText('Contenu onglet 1')).toBeInTheDocument();
    expect(screen.queryByText('Contenu onglet 2')).not.toBeInTheDocument();
  });

  it('switches content when a tab is clicked', () => {
    render(<SampleTabs defaultValue="tab1" />);
    fireEvent.click(screen.getByRole('tab', { name: /onglet 2/i }));
    expect(screen.queryByText('Contenu onglet 1')).not.toBeInTheDocument();
    expect(screen.getByText('Contenu onglet 2')).toBeInTheDocument();
  });

  it('does not switch when a disabled tab is clicked', () => {
    render(<SampleTabs defaultValue="tab1" />);
    fireEvent.click(screen.getByRole('tab', { name: /désactivé/i }));
    expect(screen.getByText('Contenu onglet 1')).toBeInTheDocument();
    expect(screen.queryByText('Contenu onglet 3')).not.toBeInTheDocument();
  });

  it('marks the active tab with aria-selected', () => {
    render(<SampleTabs defaultValue="tab2" />);
    expect(screen.getByRole('tab', { name: /onglet 2/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /onglet 1/i })).toHaveAttribute('aria-selected', 'false');
  });

  it('marks disabled tab as disabled', () => {
    render(<SampleTabs />);
    expect(screen.getByRole('tab', { name: /désactivé/i })).toBeDisabled();
  });

  it('renders the tabpanel role on content', () => {
    render(<SampleTabs defaultValue="tab1" />);
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });
});
