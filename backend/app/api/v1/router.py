from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, users, contracts, wallet, channels,
    integrations, collaboration, management,
    admin_review, admin_audit, admin_settings, admin_users,
    support, property, ratings, consultant,
    contracts_specialized, ml_endpoints, contract_installments, contracts_unified,
    inquiries, agent_team, contract_articles, blog, admin_panel, lease_flow,
)
from app.api.v1.websocket_routes import router as ws_router

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
router.include_router(users.router, prefix="/users", tags=["Users"])
router.include_router(contracts.router, prefix="/contracts", tags=["Contracts"])
router.include_router(wallet.router, prefix="/wallet", tags=["Wallet"])
router.include_router(channels.router, prefix="/channels")
router.include_router(integrations.router, prefix="/integrations")
router.include_router(collaboration.router, prefix="/collaboration")
router.include_router(management.router, prefix="/management")
router.include_router(admin_review.router, prefix="/admin/review")
router.include_router(admin_audit.router, prefix="/admin")
router.include_router(admin_settings.router, prefix="/admin")
router.include_router(admin_users.router, prefix="/admin")
router.include_router(support.router, prefix="/support")
router.include_router(property.router)
router.include_router(ratings.router)
router.include_router(consultant.router)
router.include_router(contracts_specialized.router, prefix="/specialized")
router.include_router(contracts_specialized.router)
router.include_router(ml_endpoints.router)
router.include_router(contract_installments.router)
router.include_router(contracts_unified.router)
router.include_router(inquiries.router)
router.include_router(agent_team.router)
router.include_router(contract_articles.router)
router.include_router(blog.router)
router.include_router(admin_panel.router)
router.include_router(lease_flow.router)
router.include_router(ws_router)
