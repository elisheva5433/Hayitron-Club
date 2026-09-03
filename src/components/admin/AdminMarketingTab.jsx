function AdminMarketingTab({
  bannerForm,
  setBannerForm,
  handleBannerSubmit,
  handleBannerFileChange,
  summary,
  handleBannerStatus,
  broadcastsList,
  announcementForm,
  setAnnouncementForm,
  handleAnnouncementSubmit,
  announcementsList,
  editingAnnouncementId,
  editingAnnouncementForm,
  setEditingAnnouncementForm,
  saveAnnouncementEdit,
  setEditingAnnouncementId,
  handleAnnouncementToggle,
  startAnnouncementEdit,
  handleAnnouncementDelete,
  showNewsletter,
  setShowNewsletter,
  newsletterSubject,
  setNewsletterSubject,
  newsletterText,
  setNewsletterText,
  sendNewsletter,
}) {
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול באנרים ופרסום</h3>
          <form onSubmit={handleBannerSubmit} style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem' }}>
            <input placeholder="כותרת באנר" value={bannerForm.title} onChange={(event) => setBannerForm((current) => ({ ...current, title: event.target.value }))} />
            <select value={bannerForm.placement} onChange={(event) => setBannerForm((current) => ({ ...current, placement: event.target.value }))}>
              <option>עמוד הבית</option>
              <option>עמוד הטבות</option>
              <option>עמוד קהילה</option>
            </select>
            <input type="file" accept="image/*" onChange={handleBannerFileChange} />
            <input placeholder="או נתיב תמונה קיים, למשל /uploads/banner-1.jpg" value={bannerForm.imagePath} onChange={(event) => setBannerForm((current) => ({ ...current, imagePath: event.target.value }))} />
            <button className="btn-primary" type="submit">הוסף באנר</button>
          </form>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {summary.banners.map((banner) => (
              <div key={banner.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{banner.title}</div>
                  <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>{banner.placement}</div>
                  <div style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{banner.imagePath || 'ללא תמונה'}</div>
                  {banner.imagePath ? <img src={banner.imagePath} alt={banner.title} style={{ width: '120px', height: '60px', objectFit: 'cover', borderRadius: '10px', marginTop: '0.5rem' }} /> : null}
                </div>
                <button className={banner.status === 'active' ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={() => handleBannerStatus(banner.id, banner.status === 'active' ? 'draft' : 'active')} type="button">
                  {banner.status === 'active' ? 'העבר לטיוטה' : 'הפעל'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>יומן דיוור</h3>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {broadcastsList.items.length ? broadcastsList.items.map((item) => (
              <div key={item.id} className="tile">
                <div style={{ fontWeight: 700 }}>{item.subject}</div>
                <div style={{ color: 'var(--ink-soft)', fontSize: '0.85rem' }}>נשלח ל-{item.recipients} מנויים</div>
                <div style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{item.createdAt}</div>
              </div>
            )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נשלחו הודעות מרוכזות.</div>}
          </div>
          {broadcastsList.items.length < broadcastsList.total ? (
            <button className="btn-ghost" style={{ marginTop: '0.9rem' }} type="button" onClick={broadcastsList.loadMore} disabled={broadcastsList.loadingMore}>
              {broadcastsList.loadingMore ? 'טוען...' : 'טען עוד'}
            </button>
          ) : null}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול הודעות מנהל (באנר בעמוד הקהילה)</h3>
          <form onSubmit={handleAnnouncementSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 120px auto', gap: '0.75rem', marginBottom: '1rem', alignItems: 'start' }}>
            <input placeholder="טקסט ההודעה" value={announcementForm.bannerText} onChange={(event) => setAnnouncementForm((current) => ({ ...current, bannerText: event.target.value }))} />
            <input type="number" placeholder="סדר הצגה" value={announcementForm.orderNo} onChange={(event) => setAnnouncementForm((current) => ({ ...current, orderNo: event.target.value }))} />
            <button className="btn-primary" type="submit" style={{ marginTop: 0 }}>הוסף הודעה</button>
          </form>
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {announcementsList.items.length ? announcementsList.items.map((announcement) => (
              <div key={announcement.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
                {editingAnnouncementId === announcement.id ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: '0.5rem', width: '100%' }}>
                    <input value={editingAnnouncementForm.bannerText} onChange={(event) => setEditingAnnouncementForm((current) => ({ ...current, bannerText: event.target.value }))} placeholder="טקסט ההודעה" />
                    <input type="number" value={editingAnnouncementForm.orderNo} onChange={(event) => setEditingAnnouncementForm((current) => ({ ...current, orderNo: event.target.value }))} placeholder="סדר הצגה" />
                    <div style={{ display: 'flex', gap: '0.5rem', gridColumn: '1 / -1' }}>
                      <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveAnnouncementEdit(announcement.id)}>שמור עריכה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingAnnouncementId(null)}>בטל</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div style={{ fontWeight: 700 }}>{announcement.bannerText}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סדר הצגה: {announcement.orderNo}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button className={announcement.isActive ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => handleAnnouncementToggle(announcement)}>
                        {announcement.isActive ? 'הסתר' : 'הפעל'}
                      </button>
                      <button className="btn-primary" style={{ marginTop: 0, fontSize: '0.8rem' }} type="button" onClick={() => startAnnouncementEdit(announcement)}>עריכה</button>
                      <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)' }} type="button" onClick={() => handleAnnouncementDelete(announcement.id)}>מחיקה</button>
                    </div>
                  </>
                )}
              </div>
            )) : <div style={{ color: 'var(--ink-soft)' }}>עדיין לא נוספו הודעות מנהל.</div>}
          </div>
          {announcementsList.items.length < announcementsList.total ? (
            <button className="btn-ghost" style={{ marginTop: '0.9rem' }} type="button" onClick={announcementsList.loadMore} disabled={announcementsList.loadingMore}>
              {announcementsList.loadingMore ? 'טוען...' : 'טען עוד'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Newsletter */}
      <div>
        <h3 className="font-display" style={{ marginBottom: '1rem', fontSize: '1.25rem' }}>דיוור ותקשורת</h3>
        {!showNewsletter ? (
          <button className="btn-primary" onClick={() => setShowNewsletter(true)} type="button">✉️ שלח הודעה לכל המשתמשים</button>
        ) : (
          <div className="card card-body" style={{ maxWidth: '600px' }}>
            <input
              placeholder="כותרת ההודעה"
              value={newsletterSubject}
              onChange={(e) => setNewsletterSubject(e.target.value)}
              style={{ marginBottom: '0.75rem' }}
            />
            <textarea
              placeholder="כתוב הודעה לכל מנויי המערכת..."
              value={newsletterText}
              onChange={(e) => setNewsletterText(e.target.value)}
              style={{ width: '100%', height: '120px', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--line)', fontFamily: 'inherit', resize: 'vertical', direction: 'rtl' }}
            />
            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
              <button className="btn-primary" onClick={sendNewsletter} type="button">שלח</button>
              <button className="btn-ghost" onClick={() => setShowNewsletter(false)} type="button">בטל</button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default AdminMarketingTab;
