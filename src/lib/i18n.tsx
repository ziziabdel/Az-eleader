import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang, Product } from './types'

/** clé → [français, arabe, anglais] */
const D = {
  app_name: ['Distrib Terrain', 'ديستريب تيران', 'Distrib Terrain'],
  tagline: ['Commandes, tournées et audits pour la distribution', 'الطلبيات والجولات والتدقيق لقطاع التوزيع', 'Orders, routes and audits for distribution'],
  demo_mode: ['Mode démo', 'وضع العرض', 'Demo mode'],
  demo_explain: ['Données d\'exemple stockées sur cet appareil uniquement.', 'بيانات تجريبية محفوظة على هذا الجهاز فقط.', 'Sample data stored on this device only.'],
  choose_profile: ['Choisissez un profil pour essayer', 'اختر حسابا للتجربة', 'Choose a profile to try'],
  email: ['E-mail', 'البريد الإلكتروني', 'Email'],
  password: ['Mot de passe', 'كلمة المرور', 'Password'],
  login: ['Se connecter', 'تسجيل الدخول', 'Sign in'],
  logout: ['Se déconnecter', 'تسجيل الخروج', 'Sign out'],
  login_error: ['Identifiants incorrects', 'بيانات الدخول غير صحيحة', 'Invalid credentials'],
  reset_demo: ['Réinitialiser la démo', 'إعادة تعيين العرض', 'Reset demo'],
  language: ['Langue', 'اللغة', 'Language'],

  // rôles
  role_admin: ['Administrateur', 'مسؤول', 'Administrator'],
  role_manager: ['Manager', 'مدير', 'Manager'],
  role_sales: ['Commercial', 'مندوب مبيعات', 'Sales rep'],
  role_merch: ['Merchandiseur', 'منسق عرض', 'Merchandiser'],
  role_customer: ['Client (point de vente)', 'زبون (نقطة بيع)', 'Customer (store)'],

  // navigation
  nav_dashboard: ['Tableau de bord', 'لوحة القيادة', 'Dashboard'],
  nav_orders: ['Commandes', 'الطلبيات', 'Orders'],
  nav_customers: ['Clients', 'الزبائن', 'Customers'],
  nav_products: ['Produits', 'المنتجات', 'Products'],
  nav_pricing: ['Tarifs & promos', 'الأسعار والعروض', 'Pricing & promos'],
  nav_routes: ['Tournées', 'الجولات', 'Routes'],
  nav_visits: ['Visites', 'الزيارات', 'Visits'],
  nav_surveys: ['Enquêtes', 'الاستبيانات', 'Surveys'],
  nav_audits: ['Résultats d\'audit', 'نتائج التدقيق', 'Audit results'],
  nav_claims: ['Réclamations', 'الشكايات', 'Claims'],
  nav_targets: ['Objectifs', 'الأهداف', 'Targets'],
  nav_users: ['Utilisateurs', 'المستخدمون', 'Users'],
  nav_settings: ['Paramètres', 'الإعدادات', 'Settings'],
  nav_today: ['Ma tournée', 'جولتي', 'My route'],
  nav_my_orders: ['Mes commandes', 'طلبياتي', 'My orders'],
  nav_catalog: ['Catalogue', 'الكتالوج', 'Catalog'],
  nav_cart: ['Panier', 'السلة', 'Cart'],
  nav_more: ['Plus', 'المزيد', 'More'],

  // commun
  search: ['Rechercher…', 'بحث…', 'Search…'],
  add: ['Ajouter', 'إضافة', 'Add'],
  new: ['Nouveau', 'جديد', 'New'],
  edit: ['Modifier', 'تعديل', 'Edit'],
  delete: ['Supprimer', 'حذف', 'Delete'],
  save: ['Enregistrer', 'حفظ', 'Save'],
  cancel: ['Annuler', 'إلغاء', 'Cancel'],
  close: ['Fermer', 'إغلاق', 'Close'],
  confirm_delete: ['Supprimer définitivement ?', 'هل تريد الحذف نهائيا؟', 'Delete permanently?'],
  all: ['Tous', 'الكل', 'All'],
  none: ['Aucun', 'لا شيء', 'None'],
  empty: ['Rien à afficher pour le moment.', 'لا يوجد شيء للعرض حاليا.', 'Nothing to show yet.'],
  yes: ['Oui', 'نعم', 'Yes'],
  no: ['Non', 'لا', 'No'],
  name: ['Nom', 'الاسم', 'Name'],
  phone: ['Téléphone', 'الهاتف', 'Phone'],
  city: ['Ville', 'المدينة', 'City'],
  address: ['Adresse', 'العنوان', 'Address'],
  contact: ['Contact', 'المسؤول', 'Contact'],
  type: ['Type', 'النوع', 'Type'],
  status: ['Statut', 'الحالة', 'Status'],
  date: ['Date', 'التاريخ', 'Date'],
  period: ['Période', 'الفترة', 'Period'],
  active: ['Actif', 'نشط', 'Active'],
  inactive: ['Inactif', 'غير نشط', 'Inactive'],
  actions: ['Actions', 'إجراءات', 'Actions'],
  export_csv: ['Exporter (Excel/CSV)', 'تصدير (Excel/CSV)', 'Export (Excel/CSV)'],
  print: ['Imprimer / PDF', 'طباعة / PDF', 'Print / PDF'],
  details: ['Détail', 'التفاصيل', 'Details'],
  back: ['Retour', 'رجوع', 'Back'],
  required: ['obligatoire', 'إجباري', 'required'],
  sales_rep: ['Commercial', 'المندوب', 'Sales rep'],
  customer: ['Client', 'الزبون', 'Customer'],
  comment: ['Commentaire', 'ملاحظة', 'Comment'],
  note: ['Note', 'ملاحظة', 'Note'],
  ice: ['ICE', 'التعريف الموحد للمقاولة', 'ICE'],
  today: ['Aujourd\'hui', 'اليوم', 'Today'],
  this_month: ['Ce mois-ci', 'هذا الشهر', 'This month'],
  last_30: ['30 derniers jours', 'آخر 30 يوما', 'Last 30 days'],

  // synchro
  online: ['En ligne', 'متصل', 'Online'],
  offline: ['Hors ligne', 'غير متصل', 'Offline'],
  pending_sync: ['{n} en attente d\'envoi', '{n} في انتظار الإرسال', '{n} waiting to sync'],
  synced: ['Synchronisé', 'تمت المزامنة', 'Synced'],
  sync_now: ['Synchroniser', 'مزامنة', 'Sync now'],

  // produits
  ref: ['Référence', 'المرجع', 'Reference'],
  category: ['Catégorie', 'الفئة', 'Category'],
  brand: ['Marque', 'العلامة', 'Brand'],
  price_ht: ['Prix HT (DH)', 'الثمن دون رسوم (درهم)', 'Price excl. VAT (MAD)'],
  vat: ['TVA', 'الضريبة على القيمة المضافة', 'VAT'],
  pack_size: ['Colisage', 'عدد الوحدات في الطرد', 'Pack size'],
  barcode: ['Code-barres', 'الرمز الشريطي', 'Barcode'],
  image: ['Image (emoji ou URL)', 'صورة (رمز أو رابط)', 'Image (emoji or URL)'],
  name_fr: ['Nom (français)', 'الاسم (بالفرنسية)', 'Name (French)'],
  name_ar: ['Nom (arabe)', 'الاسم (بالعربية)', 'Name (Arabic)'],
  name_en: ['Nom (anglais)', 'الاسم (بالإنجليزية)', 'Name (English)'],
  categories: ['Catégories', 'الفئات', 'Categories'],

  // tarifs
  price_lists: ['Catégories de tarif', 'فئات الأسعار', 'Price lists'],
  price_list: ['Catégorie de tarif', 'فئة السعر', 'Price list'],
  base_price: ['Prix de base', 'السعر الأساسي', 'Base price'],
  promotions: ['Promotions', 'العروض', 'Promotions'],
  promo_percent: ['Remise %', 'تخفيض %', 'Percent off'],
  promo_free: ['X achetés + Y offerts', 'اشتر X واحصل على Y مجانا', 'Buy X get Y free'],
  buy_qty: ['Quantité achetée', 'الكمية المشتراة', 'Buy quantity'],
  free_qty: ['Quantité offerte', 'الكمية المجانية', 'Free quantity'],
  start_date: ['Début', 'البداية', 'Start'],
  end_date: ['Fin', 'النهاية', 'End'],
  products_concerned: ['Produits concernés', 'المنتجات المعنية', 'Products'],
  promo_running: ['En cours', 'جاري', 'Running'],
  promo_upcoming: ['À venir', 'قادم', 'Upcoming'],
  promo_ended: ['Terminée', 'منتهي', 'Ended'],

  // clients
  credit_limit: ['Plafond de crédit (DH)', 'سقف الائتمان (درهم)', 'Credit limit (MAD)'],
  balance: ['Encours (DH)', 'المبلغ المستحق (درهم)', 'Balance due (MAD)'],
  gps: ['Position GPS', 'الموقع الجغرافي', 'GPS location'],
  use_my_position: ['Utiliser ma position', 'استعمال موقعي', 'Use my location'],
  open_map: ['Ouvrir la carte', 'فتح الخريطة', 'Open map'],
  ct_epicerie: ['Épicerie', 'بقالة', 'Grocery'],
  ct_superette: ['Supérette', 'متجر صغير', 'Convenience store'],
  ct_supermarche: ['Supermarché', 'سوبرماركت', 'Supermarket'],
  ct_cafe: ['Café / CHR', 'مقهى', 'Café / HoReCa'],
  ct_grossiste: ['Grossiste', 'تاجر جملة', 'Wholesaler'],
  ct_pharmacie: ['Pharmacie / para', 'صيدلية', 'Pharmacy'],
  customer_history: ['Historique', 'السجل', 'History'],

  // tournées & visites
  weekday_1: ['Lundi', 'الاثنين', 'Monday'],
  weekday_2: ['Mardi', 'الثلاثاء', 'Tuesday'],
  weekday_3: ['Mercredi', 'الأربعاء', 'Wednesday'],
  weekday_4: ['Jeudi', 'الخميس', 'Thursday'],
  weekday_5: ['Vendredi', 'الجمعة', 'Friday'],
  weekday_6: ['Samedi', 'السبت', 'Saturday'],
  weekday_7: ['Dimanche', 'الأحد', 'Sunday'],
  route_of: ['Tournée de {name}', 'جولة {name}', '{name}\'s route'],
  stops: ['{n} arrêts', '{n} محطات', '{n} stops'],
  move_up: ['Monter', 'أعلى', 'Move up'],
  move_down: ['Descendre', 'أسفل', 'Move down'],
  add_to_route: ['Ajouter à la tournée', 'إضافة إلى الجولة', 'Add to route'],
  visited: ['Visité', 'تمت الزيارة', 'Visited'],
  in_progress: ['En cours', 'جارية', 'In progress'],
  to_visit: ['À visiter', 'للزيارة', 'To visit'],
  start_visit: ['Commencer la visite', 'بدء الزيارة', 'Start visit'],
  check_in: ['Arrivée (check-in)', 'الوصول', 'Check-in'],
  check_out: ['Terminer la visite', 'إنهاء الزيارة', 'End visit'],
  checkin_far: ['Vous êtes à {d} m du client : la visite est signalée au manager.', 'أنت على بعد {d} م من الزبون: سيتم إشعار المدير.', 'You are {d} m from the customer: the visit is flagged to the manager.'],
  checkin_nogps: ['Position GPS indisponible : la visite est enregistrée sans position.', 'الموقع غير متوفر: سيتم تسجيل الزيارة بدون موقع.', 'GPS unavailable: visit saved without location.'],
  visit_steps: ['Étapes de la visite', 'مراحل الزيارة', 'Visit steps'],
  step_audit: ['Audit', 'التدقيق', 'Audit'],
  step_photos: ['Photos', 'الصور', 'Photos'],
  step_order: ['Commande', 'الطلبية', 'Order'],
  step_note: ['Note de visite', 'ملاحظة الزيارة', 'Visit note'],
  take_photo: ['Prendre une photo', 'التقاط صورة', 'Take a photo'],
  caption: ['Légende', 'وصف', 'Caption'],
  duration: ['Durée', 'المدة', 'Duration'],
  distance: ['Écart GPS', 'فارق الموقع', 'GPS gap'],
  flagged: ['Signalée', 'مُبلَّغ عنها', 'Flagged'],
  visits_planned: ['Visites prévues', 'الزيارات المبرمجة', 'Planned visits'],
  visits_done: ['Visites réalisées', 'الزيارات المنجزة', 'Visits done'],
  strike_rate: ['Taux de commande', 'نسبة الطلب', 'Strike rate'],
  out_of_route: ['Hors tournée', 'خارج الجولة', 'Off-route'],
  other_customers: ['Autres clients', 'زبائن آخرون', 'Other customers'],
  no_route_today: ['Pas de tournée prévue aujourd\'hui.', 'لا توجد جولة مبرمجة اليوم.', 'No route planned today.'],
  continue_visit: ['Reprendre la visite', 'متابعة الزيارة', 'Resume visit'],
  survey_done: ['Audit enregistré', 'تم حفظ التدقيق', 'Audit saved'],
  order_done: ['Commande enregistrée', 'تم حفظ الطلبية', 'Order saved'],

  // commandes
  order: ['Commande', 'الطلبية', 'Order'],
  new_order: ['Nouvelle commande', 'طلبية جديدة', 'New order'],
  order_number: ['N°', 'رقم', 'No.'],
  source: ['Origine', 'المصدر', 'Source'],
  src_terrain: ['Terrain', 'ميداني', 'Field'],
  src_portail: ['Portail client', 'بوابة الزبون', 'Customer portal'],
  st_envoyee: ['Envoyée', 'مرسلة', 'Sent'],
  st_a_valider: ['À valider', 'في انتظار المصادقة', 'To approve'],
  st_validee: ['Validée', 'مصادق عليها', 'Approved'],
  st_refusee: ['Refusée', 'مرفوضة', 'Rejected'],
  st_livree: ['Livrée', 'مسلمة', 'Delivered'],
  st_annulee: ['Annulée', 'ملغاة', 'Cancelled'],
  approve: ['Valider', 'مصادقة', 'Approve'],
  reject: ['Refuser', 'رفض', 'Reject'],
  mark_delivered: ['Marquer livrée', 'تحديد كمسلمة', 'Mark delivered'],
  cancel_order: ['Annuler la commande', 'إلغاء الطلبية', 'Cancel order'],
  reorder: ['Commander à nouveau', 'إعادة الطلب', 'Order again'],
  reason: ['Motif', 'السبب', 'Reason'],
  qty: ['Qté', 'الكمية', 'Qty'],
  unit_price: ['P.U. HT', 'ثمن الوحدة', 'Unit price'],
  discount: ['Remise %', 'تخفيض %', 'Discount %'],
  free: ['Gratuit', 'مجاني', 'Free'],
  total_ht: ['Total HT', 'المجموع دون رسوم', 'Total excl. VAT'],
  total_vat: ['TVA', 'الضريبة', 'VAT'],
  total_ttc: ['Total TTC', 'المجموع مع الرسوم', 'Total incl. VAT'],
  lines: ['lignes', 'أسطر', 'lines'],
  delivery_date: ['Livraison souhaitée', 'تاريخ التسليم المرغوب', 'Requested delivery'],
  signature: ['Signature du client', 'توقيع الزبون', 'Customer signature'],
  sign_here: ['Signez ici avec le doigt', 'وقّع هنا بإصبعك', 'Sign here with your finger'],
  clear: ['Effacer', 'مسح', 'Clear'],
  signature_missing: ['La signature du client est obligatoire.', 'توقيع الزبون إجباري.', 'Customer signature is required.'],
  send_order: ['Envoyer la commande', 'إرسال الطلبية', 'Send order'],
  cart_empty: ['Le panier est vide.', 'السلة فارغة.', 'The cart is empty.'],
  discount_capped: ['Remise limitée à {n} % pour votre rôle.', 'التخفيض محدود في {n}% لدورك.', 'Discount capped at {n}% for your role.'],
  credit_warning: ['Encours + commande ({a}) dépasse le plafond ({b}) : la commande sera à valider par le manager.', 'المستحق + الطلبية ({a}) يتجاوز السقف ({b}): ستحتاج الطلبية لمصادقة المدير.', 'Balance + order ({a}) exceeds the limit ({b}): the order will need manager approval.'],
  credit_exceeded: ['Plafond de crédit dépassé', 'تم تجاوز سقف الائتمان', 'Credit limit exceeded'],
  promo_applied: ['Promo', 'عرض', 'Promo'],
  in_cart: ['dans le panier', 'في السلة', 'in cart'],
  see_cart: ['Voir le panier', 'عرض السلة', 'View cart'],
  order_sent: ['Commande {n} envoyée.', 'تم إرسال الطلبية {n}.', 'Order {n} sent.'],
  vat_breakdown: ['Détail TVA', 'تفصيل الضريبة', 'VAT breakdown'],
  base: ['Base', 'الأساس', 'Base'],
  delivery_note: ['Bon de commande', 'وصل الطلبية', 'Purchase order'],
  orders_to_approve: ['Commandes à valider', 'طلبيات في انتظار المصادقة', 'Orders to approve'],

  // enquêtes
  survey: ['Enquête', 'الاستبيان', 'Survey'],
  questions: ['Questions', 'الأسئلة', 'Questions'],
  add_question: ['Ajouter une question', 'إضافة سؤال', 'Add question'],
  question: ['Question', 'السؤال', 'Question'],
  options: ['Choix (un par ligne)', 'الاختيارات (واحد في كل سطر)', 'Options (one per line)'],
  show_if: ['Afficher seulement si…', 'عرض فقط إذا…', 'Show only if…'],
  equals: ['a pour réponse', 'جوابه', 'answer is'],
  target_types: ['Types de clients concernés', 'أنواع الزبائن المعنية', 'Customer types'],
  qt_yesno: ['Oui / Non', 'نعم / لا', 'Yes / No'],
  qt_number: ['Nombre', 'رقم', 'Number'],
  qt_text: ['Texte', 'نص', 'Text'],
  qt_choice: ['Choix', 'اختيار', 'Choice'],
  qt_photo: ['Photo', 'صورة', 'Photo'],
  qt_price: ['Prix relevé', 'الثمن الملاحظ', 'Observed price'],
  answers: ['Réponses', 'الأجوبة', 'Answers'],
  responses_count: ['{n} réponses', '{n} جواب', '{n} responses'],

  // réclamations
  claim: ['Réclamation', 'الشكاية', 'Claim'],
  new_claim: ['Nouvelle réclamation', 'شكاية جديدة', 'New claim'],
  claim_produit: ['Produit', 'منتج', 'Product'],
  claim_livraison: ['Livraison', 'التسليم', 'Delivery'],
  claim_facturation: ['Facturation', 'الفوترة', 'Billing'],
  claim_merchandising: ['Demande de merchandiseur', 'طلب منسق عرض', 'Merchandiser request'],
  claim_autre: ['Autre', 'أخرى', 'Other'],
  cs_ouverte: ['Ouverte', 'مفتوحة', 'Open'],
  cs_en_cours: ['En traitement', 'قيد المعالجة', 'In progress'],
  cs_resolue: ['Résolue', 'تمت المعالجة', 'Resolved'],
  response: ['Réponse', 'الرد', 'Response'],
  description: ['Description', 'الوصف', 'Description'],

  // tableau de bord
  revenue: ['Chiffre d\'affaires HT', 'رقم المعاملات دون رسوم', 'Revenue excl. VAT'],
  revenue_by_rep: ['CA par commercial', 'رقم المعاملات حسب المندوب', 'Revenue by rep'],
  revenue_trend: ['CA par jour', 'رقم المعاملات اليومي', 'Daily revenue'],
  top_products: ['Meilleurs produits', 'أفضل المنتجات', 'Top products'],
  orders_count: ['Commandes', 'الطلبيات', 'Orders'],
  avg_basket: ['Panier moyen', 'متوسط السلة', 'Average order'],
  target: ['Objectif', 'الهدف', 'Target'],
  achievement: ['Atteinte', 'نسبة الإنجاز', 'Achievement'],
  vs_previous: ['vs période précédente', 'مقارنة بالفترة السابقة', 'vs previous period'],
  out_of_stock_rate: ['Taux de rupture (audits)', 'نسبة النفاد (التدقيق)', 'Out-of-stock rate (audits)'],
  visits_map: ['Carte des clients', 'خريطة الزبائن', 'Customer map'],
  month: ['Mois', 'الشهر', 'Month'],
  amount: ['Montant (DH)', 'المبلغ (درهم)', 'Amount (MAD)'],
  my_month: ['Mon mois', 'شهري', 'My month'],
  hello: ['Bonjour {name}', 'مرحبا {name}', 'Hello {name}'],

  // paramètres
  company: ['Entreprise', 'الشركة', 'Company'],
  max_discount_sales: ['Remise max. commercial (%)', 'أقصى تخفيض للمندوب (%)', 'Max discount, sales rep (%)'],
  max_discount_manager: ['Remise max. manager (%)', 'أقصى تخفيض للمدير (%)', 'Max discount, manager (%)'],
  gps_tolerance: ['Tolérance GPS au check-in (m)', 'هامش الموقع عند الوصول (م)', 'Check-in GPS tolerance (m)'],
  signature_required: ['Signature client obligatoire', 'توقيع الزبون إجباري', 'Customer signature required'],
  linked_customer: ['Client lié (pour le portail)', 'الزبون المرتبط (للبوابة)', 'Linked customer (portal)'],
  saved: ['Enregistré', 'تم الحفظ', 'Saved'],
  install_app: ['Installer l\'application', 'تثبيت التطبيق', 'Install the app'],
  storage_note: ['Les données sont gardées sur l\'appareil et envoyées au serveur dès qu\'il y a du réseau.', 'تُحفظ البيانات على الجهاز وتُرسل إلى الخادم عند توفر الشبكة.', 'Data is kept on the device and sent to the server when online.'],

  // vente camion, livraisons, encaissements
  role_driver: ['Livreur', 'سائق التوصيل', 'Delivery driver'],
  nav_van: ['Mon camion', 'شاحنتي', 'My truck'],
  nav_deliveries: ['Livraisons', 'التسليمات', 'Deliveries'],
  nav_vehicles: ['Camions & stock', 'الشاحنات والمخزون', 'Trucks & stock'],
  nav_payments: ['Encaissements', 'التحصيلات', 'Payments'],
  vehicle: ['Camion', 'الشاحنة', 'Truck'],
  plate: ['Immatriculation', 'رقم التسجيل', 'Plate'],
  driver: ['Conducteur', 'السائق', 'Driver'],
  stock: ['Stock', 'المخزون', 'Stock'],
  loaded: ['Chargé', 'محمل', 'Loaded'],
  sold: ['Sorti', 'خرج', 'Out'],
  remaining: ['Restant', 'المتبقي', 'Remaining'],
  available: ['dispo', 'متوفر', 'avail.'],
  load_truck: ['Charger le camion', 'شحن الشاحنة', 'Load truck'],
  adjust: ['Ajustement', 'تسوية', 'Adjustment'],
  movements: ['Mouvements', 'الحركات', 'Movements'],
  mv_chargement: ['Chargement', 'شحن', 'Load'],
  mv_vente: ['Vente directe', 'بيع مباشر', 'Direct sale'],
  mv_livraison: ['Livraison', 'تسليم', 'Delivery'],
  mv_retour: ['Retour dépôt', 'إرجاع للمستودع', 'Return to depot'],
  mv_ajustement: ['Ajustement', 'تسوية', 'Adjustment'],
  close_day: ['Clôturer la journée', 'إغلاق اليوم', 'Close the day'],
  close_day_confirm: ['Tout le stock restant retourne au dépôt. Continuer ?', 'سيعود كل المخزون المتبقي إلى المستودع. متابعة؟', 'All remaining stock goes back to the depot. Continue?'],
  day_summary: ['Arrêté de caisse du jour', 'حصيلة الصندوق اليومية', 'Daily cash summary'],
  sales_today: ['Ventes du jour', 'مبيعات اليوم', 'Today\'s sales'],
  no_vehicle: ['Aucun camion ne vous est affecté.', 'لا توجد شاحنة مخصصة لك.', 'No truck is assigned to you.'],
  mode_prevente: ['Prévente', 'طلب مسبق', 'Pre-order'],
  mode_vente_directe: ['Vente directe (camion)', 'بيع مباشر (شاحنة)', 'Direct sale (truck)'],
  not_enough_stock: ['Stock camion insuffisant', 'مخزون الشاحنة غير كاف', 'Not enough truck stock'],
  min_cash: ['Encours trop élevé : encaissez au moins {n}.', 'المستحق مرتفع: يجب تحصيل {n} على الأقل.', 'Balance too high: collect at least {n}.'],
  to_deliver: ['À livrer', 'للتسليم', 'To deliver'],
  deliver: ['Livrer', 'تسليم', 'Deliver'],
  delivered_ok: ['Commande livrée', 'تم تسليم الطلبية', 'Order delivered'],
  delivery_vehicle: ['Camion de livraison', 'شاحنة التسليم', 'Delivery truck'],
  nothing_to_deliver: ['Rien à livrer pour le moment.', 'لا يوجد شيء للتسليم حاليا.', 'Nothing to deliver right now.'],
  payment: ['Encaissement', 'التحصيل', 'Payment'],
  collect: ['Encaisser', 'تحصيل', 'Collect'],
  amount_collected: ['Montant encaissé (DH)', 'المبلغ المحصل (درهم)', 'Amount collected (MAD)'],
  pay_method: ['Mode de paiement', 'طريقة الأداء', 'Payment method'],
  pm_especes: ['Espèces', 'نقدا', 'Cash'],
  pm_cheque: ['Chèque', 'شيك', 'Cheque'],
  pm_effet: ['Effet (LCN)', 'كمبيالة', 'Bill of exchange'],
  pm_virement: ['Virement', 'تحويل', 'Transfer'],
  pay_reference: ['N° chèque / effet / virement', 'رقم الشيك / الكمبيالة / التحويل', 'Cheque / bill / transfer no.'],
  due_date: ['Échéance', 'تاريخ الاستحقاق', 'Due date'],
  on_credit: ['Reste à crédit', 'المتبقي بالدين', 'Left on credit'],
  payment_saved: ['Encaissement enregistré', 'تم تسجيل التحصيل', 'Payment saved'],
  payments_total: ['Total encaissé', 'مجموع التحصيلات', 'Total collected'],
  pay_full: ['Tout', 'الكل', 'All'],
  step_payment: ['Encaissement', 'التحصيل', 'Payment'],
} satisfies Record<string, [string, string, string]>

export type TKey = keyof typeof D
const IDX: Record<Lang, number> = { fr: 0, ar: 1, en: 2 }

export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>) {
  let s = D[key]?.[IDX[lang]] ?? String(key)
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
  return s
}

const LOCALE: Record<Lang, string> = { fr: 'fr-MA', ar: 'ar-MA', en: 'en-GB' }

interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TKey, vars?: Record<string, string | number>) => string
  dh: (n: number) => string
  num: (n: number, digits?: number) => string
  dateFmt: (iso: string | null | undefined, withTime?: boolean) => string
  productName: (p: Pick<Product, 'name_fr' | 'name_ar' | 'name_en'> | undefined) => string
}

const Ctx = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('dt:lang') as Lang) || 'fr')
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const setLang = (l: Lang) => {
    localStorage.setItem('dt:lang', l)
    setLangState(l)
  }
  // chiffres latins partout (usage courant au Maroc, y compris en arabe)
  const nf = (d: number) => new Intl.NumberFormat(LOCALE[lang] + '-u-nu-latn', { minimumFractionDigits: d, maximumFractionDigits: d })
  const value: I18n = {
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
    dh: (n) => nf(2).format(n) + (lang === 'ar' ? ' درهم' : ' DH'),
    num: (n, digits = 0) => nf(digits).format(n),
    dateFmt: (iso, withTime) => {
      if (!iso) return '—'
      const d = new Date(iso)
      return new Intl.DateTimeFormat(LOCALE[lang] + '-u-nu-latn', {
        day: '2-digit', month: '2-digit', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      }).format(d)
    },
    productName: (p) => (p ? (lang === 'ar' ? p.name_ar : lang === 'en' ? p.name_en : p.name_fr) || p.name_fr : '—'),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n() {
  const v = useContext(Ctx)
  if (!v) throw new Error('I18nProvider manquant')
  return v
}
