import { useMemo, useState } from 'react';
import QualityView from '@/components/QualityView';
import { recordSandboxOrder, reserveMarketplaceStock } from '@/lib/marketplace';
import { applyPromoCode, isPromoCodeValid } from '@/lib/pricing';
import { transitionReturn } from '@/lib/returns';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Filter,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  MoreHorizontal,
  Package,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';

type View = 'Overview' | 'Catalog' | 'Orders' | 'Inventory' | 'Returns' | 'Quality';
type OrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Return requested';

type Product = {
  id: number;
  name: string;
  seller: string;
  category: string;
  price: number;
  compareAt?: number;
  rating: number;
  reviews: number;
  stock: number;
  image: string;
  accent: string;
  featured?: boolean;
};

type Order = {
  id: string;
  customer: string;
  items: string;
  total: number;
  date: string;
  status: OrderStatus;
};

type Message = {
  role: 'assistant' | 'user';
  text: string;
};

const products: Product[] = [
  {
    id: 1,
    name: 'Arc Desk Lamp',
    seller: 'North & Form',
    category: 'Home',
    price: 148,
    compareAt: 180,
    rating: 4.9,
    reviews: 128,
    stock: 24,
    image: 'https://images.pexels.com/photos/6177596/pexels-photo-6177596.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-sky-500/35 to-blue-950/70',
    featured: true,
  },
  {
    id: 2,
    name: 'Sora Runner',
    seller: 'Morrow Athletics',
    category: 'Style',
    price: 124,
    compareAt: 160,
    rating: 4.8,
    reviews: 89,
    stock: 8,
    image: 'https://images.pexels.com/photos/11292946/pexels-photo-11292946.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-emerald-500/30 to-teal-950/70',
    featured: true,
  },
  {
    id: 3,
    name: 'Transit Pack 24L',
    seller: 'Field Notes Co.',
    category: 'Travel',
    price: 96,
    rating: 4.7,
    reviews: 214,
    stock: 3,
    image: 'https://images.pexels.com/photos/3731256/pexels-photo-3731256.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-orange-500/25 to-slate-950/80',
    featured: true,
  },
  {
    id: 4,
    name: 'Cobra Phone Stand',
    seller: 'Obsidian Objects',
    category: 'Desk',
    price: 72,
    rating: 4.6,
    reviews: 54,
    stock: 0,
    image: 'https://images.pexels.com/photos/15979670/pexels-photo-15979670.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-amber-500/30 to-yellow-950/80',
  },
  {
    id: 5,
    name: 'Cloud Knit Blanket',
    seller: 'Loom & Light',
    category: 'Home',
    price: 88,
    rating: 4.9,
    reviews: 61,
    stock: 17,
    image: 'https://images.pexels.com/photos/4087178/pexels-photo-4087178.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-cyan-500/25 to-slate-950/80',
  },
  {
    id: 6,
    name: 'Studio Carryall',
    seller: 'Field Notes Co.',
    category: 'Travel',
    price: 116,
    rating: 4.8,
    reviews: 43,
    stock: 12,
    image: 'https://images.pexels.com/photos/18510449/pexels-photo-18510449.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    accent: 'from-lime-500/20 to-green-950/80',
  },
];

const initialOrders: Order[] = [
  { id: '#MS-4821', customer: 'Ari M.', items: 'Arc Desk Lamp + 1', total: 182, date: 'Today, 10:42 AM', status: 'Processing' },
  { id: '#MS-4819', customer: 'Mina R.', items: 'Sora Runner', total: 124, date: 'Today, 09:18 AM', status: 'Shipped' },
  { id: '#MS-4811', customer: 'Jon Bell', items: 'Transit Pack 24L', total: 96, date: 'Yesterday', status: 'Delivered' },
  { id: '#MS-4806', customer: 'Sam K.', items: 'Cloud Knit Blanket', total: 88, date: 'Yesterday', status: 'Return requested' },
];

const productIds: Record<number, string> = {
  1: '11111111-1111-1111-1111-111111111101',
  2: '11111111-1111-1111-1111-111111111102',
  3: '11111111-1111-1111-1111-111111111103',
  4: '11111111-1111-1111-1111-111111111104',
  5: '11111111-1111-1111-1111-111111111105',
  6: '11111111-1111-1111-1111-111111111106',
};

const navItems: Array<{ label: View; icon: typeof LayoutDashboard }> = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Catalog', icon: Store },
  { label: 'Orders', icon: ShoppingBag },
  { label: 'Inventory', icon: Boxes },
  { label: 'Returns', icon: RotateCcw },
  { label: 'Quality', icon: BarChart3 },
];

const formatCurrency = (amount: number): string => `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function App() {
  const [activeView, setActiveView] = useState<View>('Overview');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All products');
  const [cart, setCart] = useState<number[]>([1, 3]);
  const [favorites, setFavorites] = useState<number[]>([2]);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [stock, setStock] = useState<Record<number, number>>(() => Object.fromEntries(products.map((product) => [product.id, product.stock])));
  const [showCart, setShowCart] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', text: 'Hi, I’m Sphere. Ask me to find a product, summarize your orders, or surface inventory that needs attention.' },
  ]);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [toast, setToast] = useState('');

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesSearch = `${product.name} ${product.seller} ${product.category}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === 'All products' || product.category === category;
    return matchesSearch && matchesCategory;
  }), [category, search]);

  const cartProducts = products.filter((product) => cart.includes(product.id));
  const cartSubtotal = cartProducts.reduce((total, product) => total + product.price, 0);
  const cartTotal = couponApplied ? applyPromoCode(coupon, cartSubtotal).total : cartSubtotal;
  const cartDiscount = Number((cartSubtotal - cartTotal).toFixed(2));

  const toggleCartProduct = (productId: number): void => {
    setCart((current) => current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]);
  };

  const toggleFavorite = (productId: number): void => {
    setFavorites((current) => current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId]);
  };

  const reserveItem = (productId: number): void => {
    void reserveMarketplaceStock(productIds[productId], `ops-${productId}-${Date.now()}`).then((result) => {
      if (result.ok) {
        setStock((current) => ({ ...current, [productId]: Math.max(0, current[productId] - 1) }));
      } else if (result.message) {
        setToast(result.message);
      }
    });
  };

  const markShipped = (orderId: string): void => {
    setOrders((current) => current.map((order) => order.id === orderId ? { ...order, status: 'Shipped' } : order));
  };

  const completeCheckout = (): void => {
    setCheckoutBusy(true);
    void recordSandboxOrder(cartTotal, cart.map((id) => productIds[id])).then((result) => {
      setCheckoutBusy(false);
      if (!result.ok) {
        setToast(result.message ?? 'Checkout failed. Please try again.');
        return;
      }
      setOrders((current) => [{ id: `#MS-${Math.floor(4900 + Math.random() * 80)}`, customer: 'Alex Morgan', items: `${cart.length} marketplace item${cart.length === 1 ? '' : 's'}`, total: Number(cartTotal.toFixed(2)), date: 'Just now', status: 'Processing' }, ...current]);
      setStock((current) => Object.fromEntries(Object.entries(current).map(([id, units]) => [Number(id), cart.includes(Number(id)) ? Math.max(0, units - 1) : units])));
      setCart([]);
      setCoupon('');
      setCouponApplied(false);
      setShowCart(false);
      setActiveView('Orders');
    });
  };

  const approveReturn = (): void => {
    const returnOrder = orders.find((order) => order.status === 'Return requested');
    if (!returnOrder) return;
    try {
      transitionReturn('requested', 'approved');
      setOrders((current) => current.map((order) => order.id === returnOrder.id ? { ...order, status: 'Processing' } : order));
      setToast('Return approved. The customer has been notified.');
    } catch {
      setToast('This return has already been resolved.');
    }
  };

  const askAssistant = (): void => {
    const prompt = assistantInput.trim();
    if (!prompt || assistantBusy) return;
    setMessages((current) => [...current, { role: 'user', text: prompt }]);
    setAssistantInput('');
    setAssistantBusy(true);
    window.setTimeout(() => {
      const normalized = prompt.toLowerCase();
      let response = 'I found a useful starting point: focus on the three low-stock SKUs in Inventory, then review the open return before releasing the next seller payout.';
      if (normalized.includes('product') || normalized.includes('find')) {
        response = 'For a focused workspace setup, I’d start with the Arc Desk Lamp from North & Form. It has a 4.9 rating, 128 reviews, and 24 units available.';
      } else if (normalized.includes('order')) {
        response = 'There are four recent orders in the workspace. One is awaiting processing, one is in transit, one is delivered, and one has an open return request.';
      } else if (normalized.includes('inventory') || normalized.includes('stock')) {
        response = 'Inventory attention: Transit Pack 24L is at 3 units, Sora Runner is at 8, and Cobra Phone Stand is currently unavailable. Reserve actions are guarded so stock cannot move below zero.';
      }
      setMessages((current) => [...current, { role: 'assistant', text: response }]);
      setAssistantBusy(false);
    }, 900);
  };

  return (
    <div className="app-shell min-h-screen bg-ink-950 text-slate-100">
      <aside className="sidebar fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-white/[0.07] bg-ink-950/95 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="mb-10 flex items-center gap-3 px-3">
          <div className="brand-mark"><span /></div>
          <div>
            <div className="text-[15px] font-semibold tracking-tight text-white">MarketSphere</div>
            <div className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Commerce OS</div>
          </div>
        </div>
        <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-600">Workspace</div>
        <nav className="space-y-1">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} onClick={() => setActiveView(label)} className={`sidebar-link ${activeView === label ? 'sidebar-link-active' : ''}`}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'Orders' && <span className="ml-auto rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">4</span>}
            </button>
          ))}
        </nav>
        <div className="mb-3 mt-9 px-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-600">Manage</div>
        <nav className="space-y-1">
          <button className="sidebar-link"><BarChart3 size={17} strokeWidth={1.8} /><span>Analytics</span></button>
          <button className="sidebar-link"><LifeBuoy size={17} strokeWidth={1.8} /><span>Support inbox</span><span className="ml-auto h-2 w-2 rounded-full bg-cyan-400" /></button>
          <button className="sidebar-link"><Settings size={17} strokeWidth={1.8} /><span>Settings</span></button>
        </nav>
        <div className="mt-auto rounded-2xl border border-blue-400/15 bg-gradient-to-br from-blue-500/15 to-cyan-400/[0.04] p-4">
          <div className="mb-4 flex items-center justify-between"><ShieldCheck size={18} className="text-cyan-300" /><span className="status-dot"><i /></span></div>
          <div className="text-sm font-medium text-white">Everything is healthy</div>
          <div className="mt-1 text-xs leading-5 text-slate-400">Payments, inventory, and fulfillment are operating normally.</div>
          <button className="mt-4 flex items-center gap-1 text-xs font-semibold text-cyan-300 transition hover:text-cyan-200">View system health <ChevronRight size={13} /></button>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="topbar sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-white/[0.07] bg-ink-950/80 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button className="icon-button lg:hidden" aria-label="Open navigation"><Menu size={18} /></button>
            <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex"><span>Workspace</span><ChevronRight size={13} /><span className="text-slate-300">{activeView}</span></div>
            <div className="flex items-center gap-3 sm:hidden"><div className="brand-mark small"><span /></div><span className="font-semibold text-white">MarketSphere</span></div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <button onClick={() => setShowAssistant(true)} className="assistant-trigger"><Sparkles size={15} /><span className="hidden sm:inline">Ask Sphere</span></button>
            <button className="icon-button relative" aria-label="Notifications"><Bell size={18} /><span className="notification-dot" /></button>
            <div className="relative">
              <button onClick={() => setShowProfile((current) => !current)} className="profile-button"><div className="avatar">AM</div><span className="hidden text-sm font-medium text-slate-200 sm:inline">Alex Morgan</span><ChevronDown size={14} className="text-slate-500" /></button>
              {showProfile && <div className="profile-menu"><div className="border-b border-white/[0.07] px-4 py-3"><div className="text-sm font-medium text-white">Alex Morgan</div><div className="text-xs text-slate-500">Marketplace admin</div></div><button>Account settings</button><button>Sign out</button></div>}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-5 pb-12 pt-7 sm:px-8 lg:px-10">
          {activeView === 'Overview' && <OverviewView onBrowse={() => setActiveView('Catalog')} onInventory={() => setActiveView('Inventory')} onAssistant={() => setShowAssistant(true)} />}
          {activeView === 'Catalog' && <CatalogView products={filteredProducts} category={category} search={search} stock={stock} favorites={favorites} cart={cart} onSearch={setSearch} onCategory={setCategory} onToggleFavorite={toggleFavorite} onToggleCart={toggleCartProduct} onShowCart={() => setShowCart(true)} />}
          {activeView === 'Orders' && <OrdersView orders={orders} onMarkShipped={markShipped} />}
          {activeView === 'Inventory' && <InventoryView stock={stock} onReserve={reserveItem} />}
          {activeView === 'Returns' && <ReturnsView orders={orders} onApprove={approveReturn} />}
          {activeView === 'Quality' && <QualityView />}
        </main>
      </div>

      <button onClick={() => setShowAssistant(true)} className="floating-assistant" aria-label="Open Sphere assistant"><Sparkles size={20} /></button>
      {showCart && <CartDrawer products={cartProducts} subtotal={cartSubtotal} total={cartTotal} discount={cartDiscount} coupon={coupon} couponApplied={couponApplied} onCoupon={setCoupon} onApplyCoupon={() => { if (isPromoCodeValid(coupon)) { setCouponApplied(true); } else { setToast('That promo code is not valid.'); } }} onClose={() => setShowCart(false)} onCheckout={completeCheckout} onRemove={toggleCartProduct} busy={checkoutBusy} />}
      {showAssistant && <AssistantPanel messages={messages} input={assistantInput} busy={assistantBusy} onInput={setAssistantInput} onAsk={askAssistant} onClose={() => setShowAssistant(false)} />}
      {toast && <div className="toast" role="status">{toast}<button onClick={() => setToast('')} aria-label="Dismiss">×</button></div>}
    </div>
  );
}

function OverviewView({ onBrowse, onInventory, onAssistant }: { onBrowse: () => void; onInventory: () => void; onAssistant: () => void }) {
  return (
    <>
      <section className="hero-panel relative overflow-hidden rounded-[26px] border border-white/[0.08] p-6 sm:p-8 lg:p-10">
        <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
        <div className="relative z-10 max-w-2xl">
          <div className="eyebrow"><span className="live-dot" />Live commerce workspace</div>
          <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-[1.12] tracking-[-0.04em] text-white sm:text-5xl">Make every order feel <span className="text-gradient">effortless.</span></h1>
          <p className="mt-5 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">The operating layer for ambitious sellers. Discover what is moving, what needs attention, and where your next growth signal is hiding.</p>
          <div className="mt-7 flex flex-wrap gap-3"><button onClick={onBrowse} className="primary-button">Browse marketplace <ArrowUpRight size={16} /></button><button onClick={onInventory} className="secondary-button">Review inventory <Boxes size={16} /></button></div>
        </div>
        <div className="hero-stat-card relative z-10 mt-8 max-w-[280px] lg:absolute lg:bottom-9 lg:right-10 lg:mt-0"><div className="flex items-center justify-between"><span className="text-xs text-slate-400">Today’s gross sales</span><span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">+18.4%</span></div><div className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">$24,892<span className="text-lg text-slate-500">.40</span></div><div className="mini-chart mt-4"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div><div className="mt-3 flex justify-between text-[10px] text-slate-500"><span>12am</span><span>Now</span></div></div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={<ShoppingCart size={17} />} label="Orders today" value="184" trend="12.6%" positive accent="blue" />
        <MetricCard icon={<CreditCard size={17} />} label="Avg. order value" value="$135.28" trend="4.8%" positive accent="cyan" />
        <MetricCard icon={<Package size={17} />} label="Awaiting fulfillment" value="28" trend="3.2%" accent="amber" />
        <MetricCard icon={<RotateCcw size={17} />} label="Return rate" value="2.4%" trend="0.6%" positive accent="green" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="panel-card p-5 sm:p-6"><div className="flex items-start justify-between"><div><div className="section-kicker">Performance pulse</div><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Revenue overview</h2></div><button className="select-button">Last 30 days <ChevronDown size={14} /></button></div><div className="mt-7 flex items-end gap-4"><div className="text-3xl font-semibold tracking-[-0.04em] text-white">$218,492</div><div className="mb-1 flex items-center gap-1 text-xs font-medium text-emerald-300"><ArrowUpRight size={13} /> 18.4%</div></div><div className="chart-area mt-7"><div className="chart-lines"><span /><span /><span /><span /></div><svg viewBox="0 0 700 180" preserveAspectRatio="none" className="chart-svg" aria-label="Revenue chart"><defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5ea6ff" stopOpacity=".32" /><stop offset="100%" stopColor="#5ea6ff" stopOpacity="0" /></linearGradient><linearGradient id="lineStroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#4e8dff" /><stop offset="100%" stopColor="#5eead4" /></linearGradient></defs><path d="M0,142 C38,130 56,140 82,122 S131,132 157,110 S206,98 235,117 S283,115 311,89 S359,96 386,71 S430,86 456,59 S507,74 534,48 S585,66 612,42 S661,35 700,22 L700,180 L0,180 Z" fill="url(#areaFill)" /><path d="M0,142 C38,130 56,140 82,122 S131,132 157,110 S206,98 235,117 S283,115 311,89 S359,96 386,71 S430,86 456,59 S507,74 534,48 S585,66 612,42 S661,35 700,22" fill="none" stroke="url(#lineStroke)" strokeWidth="3" strokeLinecap="round" /></svg></div><div className="mt-3 flex justify-between text-[10px] text-slate-500"><span>May 12</span><span>May 18</span><span>May 24</span><span>May 30</span><span>Jun 06</span><span>Jun 12</span></div></div>
        <div className="panel-card p-5 sm:p-6"><div className="flex items-center justify-between"><div><div className="section-kicker">Needs attention</div><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Today’s signals</h2></div><button onClick={onAssistant} className="icon-button" aria-label="Ask Sphere"><Sparkles size={16} className="text-cyan-300" /></button></div><div className="mt-6 space-y-4"><Signal icon={<Boxes size={17} />} title="3 SKUs are running low" description="Inventory needs a restock decision." color="amber" action="Review" onClick={onInventory} /><Signal icon={<RotateCcw size={17} />} title="1 return needs review" description="A customer is waiting for a response." color="blue" action="Open" onClick={() => undefined} /><Signal icon={<Truck size={17} />} title="Carrier sync complete" description="All 42 shipments updated successfully." color="green" action="View" onClick={() => undefined} /></div><button onClick={onAssistant} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] py-3 text-xs font-semibold text-slate-300 transition hover:border-blue-400/30 hover:bg-blue-400/[0.05] hover:text-white"><Sparkles size={14} className="text-cyan-300" /> Summarize my workspace</button></div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="panel-card overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6"><div><div className="section-kicker">Best performers</div><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Top products</h2></div><button onClick={onBrowse} className="text-xs font-semibold text-blue-300 transition hover:text-blue-200">View catalog <ChevronRight size={13} className="ml-1 inline" /></button></div><div className="divide-y divide-white/[0.06]">{products.slice(0, 3).map((product, index) => <div key={product.id} className="flex items-center gap-4 px-5 py-4 sm:px-6"><div className={`product-thumb bg-gradient-to-br ${product.accent}`}><img src={product.image} alt={product.name} /></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-white">{product.name}</div><div className="mt-1 text-xs text-slate-500">{product.seller} · {product.reviews} reviews</div></div><div className="hidden text-right sm:block"><div className="text-sm font-semibold text-white">{formatCurrency(product.price * (index + 8))}</div><div className="mt-1 text-[10px] text-emerald-300">+{[24, 18, 12][index]}% sales</div></div><MoreHorizontal size={17} className="text-slate-600" /></div>)}</div></div>
        <div className="panel-card p-5 sm:p-6"><div className="flex items-center justify-between"><div><div className="section-kicker">Live activity</div><h2 className="mt-1 text-lg font-semibold tracking-tight text-white">Recent orders</h2></div><button onClick={() => undefined} className="icon-button"><Filter size={15} /></button></div><div className="mt-5 space-y-4">{initialOrders.slice(0, 3).map((order) => <div key={order.id} className="flex items-center gap-3"><div className="activity-icon"><ShoppingBag size={15} /></div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-slate-200">{order.id}</span><span className="text-xs font-semibold text-white">{formatCurrency(order.total)}</span></div><div className="mt-1 truncate text-xs text-slate-500">{order.customer} · {order.items}</div></div><StatusPill status={order.status} /></div>)}</div></div>
      </section>
    </>
  );
}

function MetricCard({ icon, label, value, trend, positive, accent }: { icon: React.ReactNode; label: string; value: string; trend: string; positive?: boolean; accent: 'blue' | 'cyan' | 'amber' | 'green' }) {
  return <div className="metric-card"><div className={`metric-icon metric-${accent}`}>{icon}</div><div className="mt-4 text-xs text-slate-500">{label}</div><div className="mt-1 flex items-end justify-between"><div className="text-2xl font-semibold tracking-[-0.04em] text-white">{value}</div><div className={`mb-1 flex items-center gap-0.5 text-[11px] font-semibold ${positive ? 'text-emerald-300' : 'text-amber-300'}`}>{positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{trend}</div></div></div>;
}

function Signal({ icon, title, description, color, action, onClick }: { icon: React.ReactNode; title: string; description: string; color: 'amber' | 'blue' | 'green'; action: string; onClick: () => void }) {
  return <div className="flex items-start gap-3"><div className={`signal-icon signal-${color}`}>{icon}</div><div className="min-w-0 flex-1"><div className="text-sm font-medium text-slate-200">{title}</div><div className="mt-1 text-xs leading-5 text-slate-500">{description}</div></div><button onClick={onClick} className="mt-1 text-xs font-semibold text-slate-400 transition hover:text-white">{action}</button></div>;
}

function CatalogView({ products: visibleProducts, category, search, stock, favorites, cart, onSearch, onCategory, onToggleFavorite, onToggleCart, onShowCart }: { products: Product[]; category: string; search: string; stock: Record<number, number>; favorites: number[]; cart: number[]; onSearch: (value: string) => void; onCategory: (value: string) => void; onToggleFavorite: (id: number) => void; onToggleCart: (id: number) => void; onShowCart: () => void }) {
  const categories = ['All products', 'Home', 'Style', 'Travel', 'Desk'];
  return <>
    <PageIntro eyebrow="Marketplace" title="Find your next favorite." description="Curated objects from independent sellers, with one clear checkout and a smarter way to manage every order." action={<button onClick={onShowCart} className="primary-button"><ShoppingCart size={16} /> Cart <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{cart.length}</span></button>} />
    <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="search-box w-full lg:max-w-md"><Search size={17} className="text-slate-500" /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search products, sellers, or categories" /></div><div className="flex gap-2 overflow-x-auto pb-1">{categories.map((item) => <button key={item} onClick={() => onCategory(item)} className={`filter-pill ${category === item ? 'filter-pill-active' : ''}`}>{item}</button>)}</div></div>
    {visibleProducts.length === 0 ? <div className="panel-card mt-6 flex min-h-[300px] flex-col items-center justify-center text-center"><Search size={24} className="text-slate-600" /><h2 className="mt-4 text-lg font-semibold text-white">No products found</h2><p className="mt-2 text-sm text-slate-500">Try a different search or category.</p></div> : <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} available={stock[product.id]} favorite={favorites.includes(product.id)} inCart={cart.includes(product.id)} onFavorite={() => onToggleFavorite(product.id)} onCart={() => onToggleCart(product.id)} />)}</div>}
  </>;
}

function ProductCard({ product, available, favorite, inCart, onFavorite, onCart }: { product: Product; available: number; favorite: boolean; inCart: boolean; onFavorite: () => void; onCart: () => void }) {
  return <article className="product-card group"><div className={`product-image-wrap bg-gradient-to-br ${product.accent}`}><img src={product.image} alt={product.name} className="product-image" /><div className="absolute left-3 top-3 flex gap-2">{product.compareAt && <span className="tag tag-blue">-{Math.round((1 - product.price / product.compareAt) * 100)}%</span>}{product.featured && <span className="tag tag-dark">Featured</span>}</div><button onClick={onFavorite} className={`favorite-button ${favorite ? 'favorite-active' : ''}`} aria-label={`Favorite ${product.name}`}><Heart size={16} fill={favorite ? 'currentColor' : 'none'} /></button><div className="product-hover-action"><button onClick={onCart} className={`primary-button w-full justify-center ${inCart ? '!bg-emerald-500' : ''}`}>{inCart ? <><Check size={15} /> In cart</> : <><Plus size={15} /> Add to cart</>}</button></div></div><div className="p-4"><div className="flex items-start justify-between gap-3"><div><div className="text-sm font-semibold text-white">{product.name}</div><div className="mt-1 text-xs text-slate-500">{product.seller}</div></div><div className="text-right"><div className="text-sm font-semibold text-white">{formatCurrency(product.price)}</div>{product.compareAt && <div className="mt-0.5 text-[10px] text-slate-600 line-through">{formatCurrency(product.compareAt)}</div>}</div></div><div className="mt-4 flex items-center justify-between"><div className="flex items-center gap-1 text-xs text-amber-300"><span>★</span><span>{product.rating}</span><span className="text-slate-600">({product.reviews})</span></div><div className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${available === 0 ? 'text-rose-300' : available < 6 ? 'text-amber-300' : 'text-slate-500'}`}><span className={`h-1.5 w-1.5 rounded-full ${available === 0 ? 'bg-rose-400' : available < 6 ? 'bg-amber-400' : 'bg-emerald-400'}`} />{available === 0 ? 'Sold out' : `${available} in stock`}</div></div></div></article>;
}

function OrdersView({ orders, onMarkShipped }: { orders: Order[]; onMarkShipped: (id: string) => void }) {
  return <><PageIntro eyebrow="Operations" title="Orders, without the noise." description="Track every order from payment to doorstep. Clear states keep customers, sellers, and support in sync." action={<button className="secondary-button"><Filter size={16} /> Filter orders</button>} /><div className="mt-7 grid gap-4 sm:grid-cols-3"><MiniStat label="All orders" value="184" /><MiniStat label="Processing" value="28" tone="amber" /><MiniStat label="In transit" value="64" tone="blue" /></div><div className="panel-card mt-6 overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-white">Recent orders</h2><button className="text-xs font-semibold text-blue-300">Export CSV</button></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-[0.18em] text-slate-600"><th className="px-6 py-4 font-semibold">Order</th><th className="px-6 py-4 font-semibold">Customer</th><th className="px-6 py-4 font-semibold">Items</th><th className="px-6 py-4 font-semibold">Total</th><th className="px-6 py-4 font-semibold">Status</th><th className="px-6 py-4 font-semibold" /></tr></thead><tbody className="divide-y divide-white/[0.06]">{orders.map((order) => <tr key={order.id} className="transition hover:bg-white/[0.02]"><td className="px-6 py-5"><div className="text-sm font-semibold text-white">{order.id}</div><div className="mt-1 text-xs text-slate-600">{order.date}</div></td><td className="px-6 py-5 text-sm text-slate-300">{order.customer}</td><td className="px-6 py-5 text-sm text-slate-400">{order.items}</td><td className="px-6 py-5 text-sm font-semibold text-white">{formatCurrency(order.total)}</td><td className="px-6 py-5"><StatusPill status={order.status} /></td><td className="px-6 py-5 text-right">{order.status === 'Processing' && <button onClick={() => onMarkShipped(order.id)} className="rounded-lg border border-blue-400/20 px-3 py-2 text-xs font-semibold text-blue-300 transition hover:bg-blue-400/10">Mark shipped</button>}</td></tr>)}</tbody></table></div></div></>;
}

function InventoryView({ stock, onReserve }: { stock: Record<number, number>; onReserve: (id: number) => void }) {
  const lowStock = products.filter((product) => stock[product.id] < 10);
  return <><PageIntro eyebrow="Seller operations" title="Inventory that stays ahead." description="Manage stock across your seller network, protect reservations, and see exactly where attention is needed." action={<button className="primary-button"><Plus size={16} /> Add product</button>} /><div className="mt-7 grid gap-4 sm:grid-cols-3"><MiniStat label="Total SKUs" value="128" /><MiniStat label="Healthy stock" value="91%" tone="green" /><MiniStat label="Low stock" value={`${lowStock.length}`} tone="amber" /></div><div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]"><div className="panel-card overflow-hidden"><div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6"><div><h2 className="text-sm font-semibold text-white">Stock ledger</h2><p className="mt-1 text-xs text-slate-500">Atomic reservation view · updated just now</p></div><button className="icon-button"><Filter size={15} /></button></div><div className="divide-y divide-white/[0.06]">{products.map((product) => <div key={product.id} className="flex items-center gap-4 px-5 py-4 sm:px-6"><div className={`product-thumb bg-gradient-to-br ${product.accent}`}><img src={product.image} alt={product.name} /></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium text-white">{product.name}</div><div className="mt-1 text-xs text-slate-500">{product.seller} · SKU MS-{String(product.id).padStart(4, '0')}</div></div><div className="hidden w-28 sm:block"><div className="mb-2 flex justify-between text-[10px] text-slate-500"><span>Available</span><span>{stock[product.id]}/30</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className={`h-full rounded-full ${stock[product.id] < 6 ? 'bg-amber-400' : 'bg-blue-400'}`} style={{ width: `${Math.min(100, (stock[product.id] / 30) * 100)}%` }} /></div></div><div className={`w-20 text-right text-sm font-semibold ${stock[product.id] < 6 ? 'text-amber-300' : 'text-white'}`}>{stock[product.id]} units</div><button onClick={() => onReserve(product.id)} disabled={stock[product.id] === 0} className="ml-2 rounded-lg border border-white/[0.08] p-2 text-slate-400 transition hover:border-blue-400/30 hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Reserve ${product.name}`}><Plus size={14} /></button></div>)}</div></div><div className="space-y-5"><div className="panel-card p-5"><div className="section-kicker">Reservation guard</div><div className="mt-3 flex items-start gap-3"><div className="signal-icon signal-green"><ShieldCheck size={17} /></div><div><div className="text-sm font-medium text-white">Atomic stock protection</div><p className="mt-1 text-xs leading-5 text-slate-500">Only one buyer can claim the final unit. Duplicate payment events are safely ignored.</p></div></div><div className="mt-4 rounded-xl border border-emerald-400/10 bg-emerald-400/[0.05] px-3 py-2 text-[11px] font-medium text-emerald-300">Last reservation check passed</div></div><div className="panel-card p-5"><div className="section-kicker">Needs restock</div><div className="mt-4 space-y-4">{lowStock.slice(0, 3).map((product) => <div key={product.id} className="flex items-center gap-3"><div className="h-8 w-8 overflow-hidden rounded-lg border border-white/[0.08]"><img src={product.image} alt="" className="h-full w-full object-cover" /></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-medium text-slate-200">{product.name}</div><div className="mt-1 text-[10px] text-amber-300">{stock[product.id]} remaining</div></div><ChevronRight size={14} className="text-slate-600" /></div>)}</div></div></div></div></>;
}

function ReturnsView({ orders, onApprove }: { orders: Order[]; onApprove: () => void }) {
  const returnOrder = orders.find((order) => order.status === 'Return requested');
  return <><PageIntro eyebrow="Customer care" title="Returns with a human touch." description="Make every resolution clear, fair, and fast. Keep the full context close without losing the customer story." action={<button className="secondary-button"><LifeBuoy size={16} /> Open support inbox</button>} /><div className="mt-7 grid gap-4 sm:grid-cols-3"><MiniStat label="Open requests" value="7" tone="amber" /><MiniStat label="Avg. response" value="2h 14m" tone="blue" /><MiniStat label="Resolved this week" value="34" tone="green" /></div><div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]"><div className="panel-card p-6"><div className="flex items-center justify-between"><div><div className="section-kicker">Open request</div><h2 className="mt-1 text-lg font-semibold text-white">{returnOrder?.id ?? '#MS-4806'} · Return request</h2></div><span className="tag tag-amber">Needs review</span></div><div className="mt-7 flex gap-4"><div className="product-thumb large bg-gradient-to-br from-cyan-500/20 to-slate-950"><img src={products[4].image} alt="Cloud Knit Blanket" /></div><div><div className="text-sm font-semibold text-white">Cloud Knit Blanket</div><div className="mt-1 text-xs text-slate-500">Loom & Light · {formatCurrency(products[4].price)}</div><p className="mt-4 max-w-md text-sm leading-6 text-slate-400">“The color is slightly different from the photos. I’d like to exchange it for the natural tone.”</p></div></div><div className="mt-7 flex flex-wrap gap-3"><button onClick={onApprove} disabled={!returnOrder} className="primary-button disabled:cursor-not-allowed disabled:opacity-40"><Check size={15} /> Approve exchange</button><button className="secondary-button">Message customer</button></div></div><div className="panel-card p-6"><div className="section-kicker">Resolution policy</div><h2 className="mt-1 text-lg font-semibold text-white">Simple by default</h2><div className="mt-5 space-y-4">{['Returns within 30 days', 'Free exchange for color or size', 'Refunds issued after inspection'].map((item) => <div key={item} className="flex items-center gap-3 text-sm text-slate-300"><div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300"><Check size={13} /></div>{item}</div>)}</div><div className="mt-7 rounded-xl border border-blue-400/10 bg-blue-400/[0.05] p-4"><div className="flex gap-3"><CircleHelp size={17} className="mt-0.5 text-blue-300" /><p className="text-xs leading-5 text-slate-400">Need a second opinion? Sphere can summarize the order history before you decide.</p></div></div></div></div></>;
}

function PageIntro({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action: React.ReactNode }) {
  return <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><div className="section-kicker">{eyebrow}</div><h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white sm:text-4xl">{title}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">{description}</p></div><div className="shrink-0">{action}</div></section>;
}

function MiniStat({ label, value, tone = 'blue' }: { label: string; value: string; tone?: 'blue' | 'amber' | 'green' }) {
  return <div className="metric-card"><div className="text-xs text-slate-500">{label}</div><div className={`mt-2 text-2xl font-semibold tracking-[-0.04em] ${tone === 'amber' ? 'text-amber-300' : tone === 'green' ? 'text-emerald-300' : 'text-white'}`}>{value}</div></div>;
}

function StatusPill({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = { Processing: 'status-blue', Shipped: 'status-cyan', Delivered: 'status-green', 'Return requested': 'status-amber' };
  return <span className={`status-pill ${styles[status]}`}><span />{status}</span>;
}

function CartDrawer({ products: cartProducts, subtotal, total, discount, coupon, couponApplied, onCoupon, onApplyCoupon, onClose, onCheckout, onRemove, busy }: { products: Product[]; subtotal: number; total: number; discount: number; coupon: string; couponApplied: boolean; onCoupon: (value: string) => void; onApplyCoupon: () => void; onClose: () => void; onCheckout: () => void; onRemove: (id: number) => void; busy: boolean }) {
  return <div className="drawer-layer"><button className="drawer-backdrop" onClick={onClose} aria-label="Close cart" /><aside className="drawer"><div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-5"><div><div className="section-kicker">Your bag</div><h2 className="mt-1 text-xl font-semibold text-white">Cart summary</h2></div><button onClick={onClose} className="icon-button"><X size={18} /></button></div><div className="flex-1 overflow-y-auto px-6 py-5">{cartProducts.length === 0 ? <div className="flex h-56 flex-col items-center justify-center text-center"><ShoppingCart size={24} className="text-slate-600" /><p className="mt-4 text-sm font-medium text-slate-300">Your cart is empty</p><p className="mt-1 text-xs text-slate-500">Add something beautiful to get started.</p></div> : <div className="space-y-4">{cartProducts.map((product) => <div key={product.id} className="flex gap-3"><div className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br ${product.accent}`}><img src={product.image} alt={product.name} className="h-full w-full object-cover" /></div><div className="min-w-0 flex-1"><div className="text-sm font-medium text-white">{product.name}</div><div className="mt-1 text-xs text-slate-500">{product.seller}</div><div className="mt-2 flex items-center justify-between"><span className="text-sm font-semibold text-white">{formatCurrency(product.price)}</span><button onClick={() => onRemove(product.id)} className="text-xs text-slate-600 transition hover:text-rose-300">Remove</button></div></div></div>)}</div>}<div className="mt-8 border-t border-white/[0.07] pt-6"><div className="section-kicker">Promo code</div><div className="mt-3 flex gap-2"><input value={coupon} onChange={(event) => onCoupon(event.target.value)} placeholder="Try SPHERE10" className="field-input" /><button onClick={onApplyCoupon} className="secondary-button px-3">Apply</button></div>{couponApplied && <div className="mt-2 flex items-center gap-1 text-xs text-emerald-300"><Check size={13} /> 10% discount applied</div>}</div></div><div className="border-t border-white/[0.07] px-6 py-5"><div className="flex justify-between text-sm text-slate-400"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>{couponApplied && <div className="mt-2 flex justify-between text-sm text-emerald-300"><span>Discount</span><span>-{formatCurrency(discount)}</span></div>}<div className="mt-4 flex justify-between text-base font-semibold text-white"><span>Total</span><span>{formatCurrency(total)}</span></div><button onClick={onCheckout} disabled={!cartProducts.length || busy} className="primary-button mt-5 w-full justify-center py-3.5 disabled:cursor-not-allowed disabled:opacity-40"><CreditCard size={16} /> {busy ? 'Reserving stock…' : 'Secure checkout'}</button><div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-600"><ShieldCheck size={12} /> Sandbox payment · protected checkout</div></div></aside></div>;
}

function AssistantPanel({ messages, input, busy, onInput, onAsk, onClose }: { messages: Message[]; input: string; busy: boolean; onInput: (value: string) => void; onAsk: () => void; onClose: () => void }) {
  return <div className="assistant-layer"><button className="drawer-backdrop" onClick={onClose} aria-label="Close assistant" /><aside className="assistant-panel"><div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-5"><div className="flex items-center gap-3"><div className="assistant-icon"><Sparkles size={17} /></div><div><div className="text-sm font-semibold text-white">Sphere assistant</div><div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Grounded in your workspace</div></div></div><button onClick={onClose} className="icon-button"><X size={18} /></button></div><div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">{messages.map((message, index) => <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={message.role === 'user' ? 'assistant-user-message' : 'assistant-message'}>{message.text}{message.role === 'assistant' && index > 0 && <div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.07] pt-2 text-[10px] text-slate-600"><ShieldCheck size={11} /> Based on live workspace records</div>}</div></div>)}{busy && <div className="assistant-message flex items-center gap-1"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>}</div><div className="border-t border-white/[0.07] p-5"><div className="assistant-composer"><input value={input} onChange={(event) => onInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') onAsk(); }} placeholder="Ask about products, orders, or stock" /><button onClick={onAsk} disabled={busy || !input.trim()} aria-label="Send message"><Send size={16} /></button></div><div className="mt-3 flex gap-2 overflow-x-auto">{['Find a product', 'Summarize orders', 'Check inventory'].map((prompt) => <button key={prompt} onClick={() => onInput(prompt)} className="suggestion-chip">{prompt}</button>)}</div><p className="mt-3 text-[10px] leading-4 text-slate-600">Sphere provides suggestions from authorized workspace data. Always review before taking action.</p></div></aside></div>;
}

export default App;
