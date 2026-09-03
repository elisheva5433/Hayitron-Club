function AdminForumTab({
  forumThreadStatusFilter,
  handleForumStatusFilterChange,
  threadsQueueList,
  editingThreadId,
  editingThreadForm,
  setEditingThreadForm,
  saveThreadEdit,
  setEditingThreadId,
  startThreadEdit,
  handleForumThreadDecision,
  handleThreadDelete,
  openQuickBlock,
  quickBlockThreadId,
  toggleThreadReplies,
  viewingRepliesThreadId,
  threadRepliesLoading,
  threadReplies,
  handleReplyDelete,
  quickBlockForm,
  setQuickBlockForm,
  submitQuickBlock,
  setQuickBlockThreadId,
  blockForm,
  setBlockForm,
  usersList,
  handleForumBlockSubmit,
  blocksList,
  editingBlockId,
  editingBlockForm,
  setEditingBlockForm,
  saveBlockEdit,
  setEditingBlockId,
  handleCancelBlock,
  startBlockEdit,
  contentForm,
  setContentForm,
  handleContentSubmit,
  handleContentImageFileChange,
  contentList,
  editingContentId,
  editingContentForm,
  setEditingContentForm,
  handleEditingContentImageFileChange,
  saveContentEdit,
  setEditingContentId,
  handleContentToggle,
  startContentEdit,
  handleContentDelete,
  postFilter,
  setPostFilter,
  filteredPosts,
  handlePostStatus,
  summary,
}) {
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>אישור אשכולות פורום</h3>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
            {[
              { id: 'pending', label: 'ממתינים' },
              { id: 'approved', label: 'מאושרים' },
              { id: 'rejected', label: 'נדחו' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleForumStatusFilterChange(item.id)}
                className={forumThreadStatusFilter === item.id ? 'btn-teal' : 'btn-ghost'}
                style={{ marginTop: 0 }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {threadsQueueList.items.length ? threadsQueueList.items.map((thread) => (
              <div key={thread.id} className="tile">
                {editingThreadId === thread.id ? (
                  <div style={{ display: 'grid', gap: '0.55rem' }}>
                    <input value={editingThreadForm.title} onChange={(event) => setEditingThreadForm((current) => ({ ...current, title: event.target.value }))} placeholder="כותרת" />
                    <textarea value={editingThreadForm.text} onChange={(event) => setEditingThreadForm((current) => ({ ...current, text: event.target.value }))} placeholder="תוכן" style={{ minHeight: '80px', resize: 'vertical' }} />
                    <input value={editingThreadForm.keywords} onChange={(event) => setEditingThreadForm((current) => ({ ...current, keywords: event.target.value }))} placeholder="מילות מפתח" />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn-teal" style={{ marginTop: 0 }} onClick={() => saveThreadEdit(thread.id)} type="button">שמור עריכה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => setEditingThreadId(null)} type="button">בטל</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontWeight: 700 }}>{thread.title}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--ink-soft)' }}>{thread.category} · {thread.authorName}</div>
                    <p style={{ marginBottom: '0.6rem' }}>{thread.text}</p>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button className="btn-teal" style={{ marginTop: 0 }} onClick={() => handleForumThreadDecision(thread.id, 'approved')} type="button">אשר</button>
                      <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => handleForumThreadDecision(thread.id, 'rejected')} type="button">דחה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => startThreadEdit(thread)} type="button">עריכה מלאה</button>
                      <button className="btn-ghost" style={{ marginTop: 0, color: 'var(--coral)' }} onClick={() => handleThreadDelete(thread.id)} type="button">מחיקה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => openQuickBlock(thread)} type="button">
                        {quickBlockThreadId === thread.id ? 'סגור חסימה מהירה' : 'חסימת משתמש'}
                      </button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => toggleThreadReplies(thread.id)} type="button">
                        {viewingRepliesThreadId === thread.id ? 'סגור תגובות' : 'תגובות'}
                      </button>
                    </div>
                    {viewingRepliesThreadId === thread.id ? (
                      <div className="tile" style={{ marginTop: '0.6rem', background: 'var(--paper-2)', display: 'grid', gap: '0.5rem' }}>
                        {threadRepliesLoading ? (
                          <div style={{ color: 'var(--ink-soft)' }}>טוען תגובות...</div>
                        ) : threadReplies.length ? (
                          threadReplies.map((reply) => (
                            <div key={reply.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start', borderBottom: '1px solid var(--line)', paddingBottom: '0.5rem' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{reply.authorname}</div>
                                <div style={{ fontSize: '0.85rem' }}>{reply.text}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--ink-soft)' }}>{String(reply.createdat || '').slice(0, 16).replace('T', ' ')}</div>
                              </div>
                              <button className="btn-ghost" style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--coral)', flexShrink: 0 }} type="button" onClick={() => handleReplyDelete(reply.id)}>מחיקה</button>
                            </div>
                          ))
                        ) : (
                          <div style={{ color: 'var(--ink-soft)' }}>אין תגובות לאשכול זה.</div>
                        )}
                      </div>
                    ) : null}
                    {quickBlockThreadId === thread.id ? (
                      <div className="tile" style={{ marginTop: '0.6rem', background: 'var(--paper-2)', display: 'grid', gap: '0.5rem' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>חסימת {thread.authorName}</div>
                        <select value={quickBlockForm.scope} onChange={(event) => setQuickBlockForm((current) => ({ ...current, scope: event.target.value }))}>
                          <option value="forum">חסימת פורום בלבד</option>
                          <option value="account">חסימת חשבון מלאה</option>
                        </select>
                        <select value={quickBlockForm.blockType} onChange={(event) => setQuickBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
                          <option value="temporary">חסימה זמנית</option>
                          <option value="permanent">חסימה לצמיתות</option>
                        </select>
                        {quickBlockForm.blockType === 'temporary' ? (
                          <input type="datetime-local" value={quickBlockForm.endsAt} onChange={(event) => setQuickBlockForm((current) => ({ ...current, endsAt: event.target.value }))} />
                        ) : null}
                        <input placeholder="סיבת חסימה (חובה)" value={quickBlockForm.reasonText} onChange={(event) => setQuickBlockForm((current) => ({ ...current, reasonText: event.target.value }))} />
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn-primary" style={{ marginTop: 0 }} type="button" onClick={() => submitQuickBlock(thread)}>אשר חסימה</button>
                          <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setQuickBlockThreadId(null)}>בטל</button>
                        </div>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )) : <div style={{ color: 'var(--ink-soft)' }}>אין אשכולות ממתינים כרגע.</div>}
          </div>
          {threadsQueueList.items.length < threadsQueueList.total ? (
            <button className="btn-ghost" style={{ marginTop: '0.9rem' }} type="button" onClick={threadsQueueList.loadMore} disabled={threadsQueueList.loadingMore}>
              {threadsQueueList.loadingMore ? 'טוען...' : 'טען עוד'}
            </button>
          ) : null}
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ניהול חסימות פורום</h3>
          <form onSubmit={handleForumBlockSubmit} style={{ display: 'grid', gap: '0.65rem', marginBottom: '1rem' }}>
            <select value={blockForm.userId} onChange={(event) => setBlockForm((current) => ({ ...current, userId: event.target.value }))} required>
              <option value="">בחר משתמש לחסימה...</option>
              {usersList.items.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
            <select value={blockForm.scope} onChange={(event) => setBlockForm((current) => ({ ...current, scope: event.target.value }))}>
              <option value="forum">חסימת פורום בלבד</option>
              <option value="account">חסימת חשבון מלאה</option>
            </select>
            <select value={blockForm.blockType} onChange={(event) => setBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
              <option value="temporary">חסימה זמנית</option>
              <option value="permanent">חסימה קבועה</option>
            </select>
            {blockForm.blockType === 'temporary' ? (
              <input type="datetime-local" value={blockForm.endsAt} onChange={(event) => setBlockForm((current) => ({ ...current, endsAt: event.target.value }))} />
            ) : null}
            <input placeholder="סיבת חסימה (חובה)" value={blockForm.reasonText} onChange={(event) => setBlockForm((current) => ({ ...current, reasonText: event.target.value }))} />
            <button className="btn-primary" type="submit">חסום משתמש</button>
          </form>
          <div style={{ display: 'grid', gap: '0.55rem', maxHeight: '300px', overflowY: 'auto' }}>
            {blocksList.items.map((block) => (
              <div key={block.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', alignItems: 'center' }}>
                {editingBlockId === block.id ? (
                  <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                    <select value={editingBlockForm.scope} onChange={(event) => setEditingBlockForm((current) => ({ ...current, scope: event.target.value }))}>
                      <option value="forum">חסימת פורום בלבד</option>
                      <option value="account">חסימת חשבון מלאה</option>
                    </select>
                    <select value={editingBlockForm.blockType} onChange={(event) => setEditingBlockForm((current) => ({ ...current, blockType: event.target.value }))}>
                      <option value="temporary">חסימה זמנית</option>
                      <option value="permanent">חסימה קבועה</option>
                    </select>
                    {editingBlockForm.blockType === 'temporary' ? <input type="datetime-local" value={editingBlockForm.endsAt} onChange={(event) => setEditingBlockForm((current) => ({ ...current, endsAt: event.target.value }))} /> : null}
                    <input value={editingBlockForm.reasonText} onChange={(event) => setEditingBlockForm((current) => ({ ...current, reasonText: event.target.value }))} placeholder="סיבת חסימה" />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveBlockEdit(block.id)}>שמור עריכה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingBlockId(null)}>בטל</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div style={{ fontWeight: 700 }}>{block.userName} ({block.userEmail})</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{block.scope === 'account' ? 'חסימת חשבון מלאה' : 'חסימת פורום'} · {block.blockType} · התחלה: {block.startsAt}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סיום: {block.endsAt || 'ללא'}</div>
                      {block.reasonText ? <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>סיבה: {block.reasonText}</div> : null}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {!block.cancelledAt ? <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handleCancelBlock(block.id)} type="button">בטל חסימה</button> : <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>בוטלה</span>}
                      <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => startBlockEdit(block)} type="button">עריכה מלאה</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          {blocksList.items.length < blocksList.total ? (
            <button className="btn-ghost" style={{ marginTop: '0.9rem' }} type="button" onClick={blocksList.loadMore} disabled={blocksList.loadingMore}>
              {blocksList.loadingMore ? 'טוען...' : 'טען עוד'}
            </button>
          ) : null}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>תוכן קהילתי דינמי</h3>
          <form onSubmit={handleContentSubmit} style={{ display: 'grid', gap: '0.65rem', marginBottom: '1rem' }}>
            <select value={contentForm.itemType} onChange={(event) => setContentForm((current) => ({ ...current, itemType: event.target.value }))}>
              <option value="article">מאמר</option>
              <option value="survey">סקר שוק</option>
              <option value="guide">מידע כללי</option>
            </select>
            <input placeholder="כותרת" value={contentForm.title} onChange={(event) => setContentForm((current) => ({ ...current, title: event.target.value }))} />
            <textarea placeholder="תוכן" value={contentForm.text} onChange={(event) => setContentForm((current) => ({ ...current, text: event.target.value }))} style={{ minHeight: '90px', resize: 'vertical' }} />
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונה לפריט</label>
              <input type="file" accept="image/*" onChange={handleContentImageFileChange} />
              {contentForm.imageBase64 ? (
                <img src={contentForm.imageBase64} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '90px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
              ) : null}
            </div>
            <button className="btn-primary" type="submit">הוסף פריט תוכן</button>
          </form>
          <div style={{ display: 'grid', gap: '0.6rem', maxHeight: '300px', overflowY: 'auto' }}>
            {contentList.items.map((item) => (
              <div key={item.id} className="tile" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem' }}>
                {editingContentId === item.id ? (
                  <div style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
                    <select value={editingContentForm.itemType} onChange={(event) => setEditingContentForm((current) => ({ ...current, itemType: event.target.value }))}>
                      <option value="article">מאמר</option>
                      <option value="survey">סקר שוק</option>
                      <option value="guide">מידע כללי</option>
                    </select>
                    <input value={editingContentForm.title} onChange={(event) => setEditingContentForm((current) => ({ ...current, title: event.target.value }))} placeholder="כותרת" />
                    <textarea value={editingContentForm.text} onChange={(event) => setEditingContentForm((current) => ({ ...current, text: event.target.value }))} placeholder="תוכן" style={{ minHeight: '80px', resize: 'vertical' }} />
                    <input type="number" value={editingContentForm.orderNo} onChange={(event) => setEditingContentForm((current) => ({ ...current, orderNo: Number(event.target.value || 0) }))} placeholder="סדר" />
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--ink-soft)', marginBottom: '0.35rem' }}>תמונה לפריט</label>
                      <input type="file" accept="image/*" onChange={handleEditingContentImageFileChange} />
                      {(editingContentForm.imageBase64 || editingContentForm.imageLink) ? (
                        <img src={editingContentForm.imageBase64 || editingContentForm.imageLink} alt="תצוגה מקדימה" style={{ marginTop: '0.5rem', height: '80px', borderRadius: '8px', objectFit: 'contain', background: 'var(--paper-2)' }} />
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn-teal" style={{ marginTop: 0 }} type="button" onClick={() => saveContentEdit(item.id)}>שמור עריכה</button>
                      <button className="btn-ghost" style={{ marginTop: 0 }} type="button" onClick={() => setEditingContentId(null)}>בטל</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div style={{ fontWeight: 700 }}>{item.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>{item.itemType}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <button className={item.isActive ? 'btn-ghost' : 'btn-teal'} style={{ marginTop: 0 }} onClick={() => handleContentToggle(item)} type="button">
                        {item.isActive ? 'הסתר' : 'הפעל'}
                      </button>
                      <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => startContentEdit(item)} type="button">עריכה מלאה</button>
                      <button className="btn-ghost" style={{ marginTop: 0, color: 'var(--coral)' }} onClick={() => handleContentDelete(item.id)} type="button">מחיקה</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          {contentList.items.length < contentList.total ? (
            <button className="btn-ghost" style={{ marginTop: '0.9rem' }} type="button" onClick={contentList.loadMore} disabled={contentList.loadingMore}>
              {contentList.loadingMore ? 'טוען...' : 'טען עוד'}
            </button>
          ) : null}
        </div>

      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <h3 className="font-display" style={{ margin: 0, fontSize: '1.25rem' }}>ניהול פורום וסינון תכנים</h3>
            <select value={postFilter} onChange={(event) => setPostFilter(event.target.value)} style={{ maxWidth: '180px' }}>
              <option value="all">כל הפוסטים</option>
              <option value="visible">גלויים</option>
              <option value="flagged">מסומנים</option>
              <option value="hidden">מוסתרים</option>
            </select>
          </div>
          <div style={{ display: 'grid', gap: '0.75rem', maxHeight: '420px', overflowY: 'auto' }}>
            {filteredPosts.map((post) => (
              <div key={post.id} className="tile">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.5rem' }}>
                  <strong>{post.author}</strong>
                  <span style={{ color: 'var(--ink-soft)', fontSize: '0.8rem' }}>{post.createdAt}</span>
                </div>
                <p style={{ marginTop: 0 }}>{post.text}</p>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'visible')} type="button">אשר</button>
                  <button className="btn-ghost" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'flagged')} type="button">סמן לבדיקה</button>
                  <button className="btn-primary" style={{ marginTop: 0 }} onClick={() => handlePostStatus(post.id, 'hidden')} type="button">הסתר</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card card-body">
          <h3 className="font-display" style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1.25rem' }}>ביצועי סקרים</h3>
          <div style={{ display: 'grid', gap: '1rem' }}>
            {summary.surveys.map((survey) => (
              <div key={survey.id} className="tile">
                <div style={{ fontWeight: 700, marginBottom: '0.75rem' }}>{survey.title}</div>
                <div style={{ display: 'grid', gap: '0.55rem' }}>
                  {survey.answers.map((answer) => (
                    <div key={answer.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                        <span>{answer.label}</span>
                        <span className="font-num">{answer.count}</span>
                      </div>
                      <div style={{ height: '8px', background: 'var(--paper-2)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, Number(answer.count))}%`, height: '100%', background: 'var(--coral)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export default AdminForumTab;
